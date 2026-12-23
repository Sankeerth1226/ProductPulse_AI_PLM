"""High-performance SQLite database layer for ProductPulse AI-PLM.

Optimized with WAL (Write-Ahead Logging), memory-mapped I/O, RAM temp storage,
compressed dataset blob persistence (raw + processed), and indexed tables for
sub-millisecond metadata reads and instant multi-dataset switching.
"""
import gzip
import json
import os
import sqlite3
import threading
import time
from contextlib import contextmanager
from typing import Any, Dict, List, Optional, Tuple


class FastAnalyticsDB:
    """Thread-safe, WAL-optimized SQLite database for multi-dataset PLM analytics."""

    def __init__(self, db_path: str):
        self.db_path = db_path
        os.makedirs(os.path.dirname(os.path.abspath(db_path)), exist_ok=True)
        self._local = threading.local()
        self._init_schema()

    def _get_conn(self) -> sqlite3.Connection:
        conn = getattr(self._local, "conn", None)
        if conn is None:
            conn = sqlite3.connect(self.db_path, check_same_thread=False, timeout=15.0)
            conn.row_factory = sqlite3.Row
            # High-speed SQLite performance pragmas
            conn.execute("PRAGMA journal_mode = WAL;")
            conn.execute("PRAGMA synchronous = NORMAL;")
            conn.execute("PRAGMA temp_store = MEMORY;")
            conn.execute("PRAGMA cache_size = -64000;")  # 64 MB page cache
            conn.execute("PRAGMA mmap_size = 268435456;")  # 256 MB mmap
            conn.execute("PRAGMA foreign_keys = ON;")
            self._local.conn = conn
        return conn

    @contextmanager
    def transaction(self):
        conn = self._get_conn()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise

    def _init_schema(self) -> None:
        with self.transaction() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS datasets (
                    id TEXT PRIMARY KEY,
                    filename TEXT NOT NULL,
                    file_format TEXT NOT NULL DEFAULT 'csv',
                    uploaded_at REAL NOT NULL,
                    raw_rows INTEGER NOT NULL,
                    raw_cols INTEGER NOT NULL,
                    missing_count INTEGER NOT NULL,
                    duplicate_count INTEGER NOT NULL,
                    health_score REAL NOT NULL,
                    columns_json TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'raw'
                );

                CREATE TABLE IF NOT EXISTS dataset_blobs (
                    dataset_id TEXT PRIMARY KEY,
                    raw_csv_gz BLOB NOT NULL,
                    current_csv_gz BLOB NOT NULL,
                    updated_at REAL NOT NULL,
                    FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS pipeline_runs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    dataset_id TEXT NOT NULL,
                    stage TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    duration_ms REAL NOT NULL,
                    summary_json TEXT NOT NULL,
                    FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS model_benchmarks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    dataset_id TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    model_type TEXT NOT NULL,
                    target_col TEXT NOT NULL,
                    features_json TEXT NOT NULL,
                    r2_score REAL NOT NULL,
                    adj_r2_score REAL NOT NULL,
                    rmse REAL NOT NULL,
                    mae REAL NOT NULL,
                    duration_ms REAL NOT NULL,
                    FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_datasets_uploaded
                    ON datasets(uploaded_at DESC);
                CREATE INDEX IF NOT EXISTS idx_pipeline_dataset_stage
                    ON pipeline_runs(dataset_id, stage, created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_benchmarks_dataset_r2
                    ON model_benchmarks(dataset_id, r2_score DESC);
                """
            )

    def save_dataset(
        self,
        dataset_id: str,
        filename: str,
        file_format: str,
        raw_rows: int,
        raw_cols: int,
        missing_count: int,
        duplicate_count: int,
        health_score: float,
        columns: List[str],
        raw_csv_bytes: bytes,
    ) -> float:
        t0 = time.perf_counter()
        gz_blob = gzip.compress(raw_csv_bytes, compresslevel=3)
        now = time.time()
        with self.transaction() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO datasets
                (id, filename, file_format, uploaded_at, raw_rows, raw_cols, missing_count,
                 duplicate_count, health_score, columns_json, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'raw')
                """,
                (
                    dataset_id,
                    filename,
                    file_format,
                    now,
                    raw_rows,
                    raw_cols,
                    missing_count,
                    duplicate_count,
                    health_score,
                    json.dumps(columns),
                ),
            )
            conn.execute(
                """
                INSERT OR REPLACE INTO dataset_blobs (dataset_id, raw_csv_gz, current_csv_gz, updated_at)
                VALUES (?, ?, ?, ?)
                """,
                (dataset_id, gz_blob, gz_blob, now),
            )
        return round((time.perf_counter() - t0) * 1000.0, 3)

    def update_dataset_blob(
        self,
        dataset_id: str,
        current_csv_bytes: bytes,
        status: str,
        health_score: Optional[float] = None,
    ) -> float:
        t0 = time.perf_counter()
        gz_blob = gzip.compress(current_csv_bytes, compresslevel=3)
        with self.transaction() as conn:
            conn.execute(
                "UPDATE dataset_blobs SET current_csv_gz = ?, updated_at = ? WHERE dataset_id = ?",
                (gz_blob, time.time(), dataset_id),
            )
            if health_score is not None:
                conn.execute(
                    "UPDATE datasets SET status = ?, health_score = ? WHERE id = ?",
                    (status, health_score, dataset_id),
                )
            else:
                conn.execute("UPDATE datasets SET status = ? WHERE id = ?", (status, dataset_id))
        return round((time.perf_counter() - t0) * 1000.0, 3)

    def load_dataset_blobs(self, dataset_id: str) -> Optional[Tuple[Dict[str, Any], bytes, bytes, float]]:
        t0 = time.perf_counter()
        conn = self._get_conn()
        meta = conn.execute("SELECT * FROM datasets WHERE id = ?", (dataset_id,)).fetchone()
        blob = conn.execute("SELECT raw_csv_gz, current_csv_gz FROM dataset_blobs WHERE dataset_id = ?", (dataset_id,)).fetchone()
        if not meta or not blob:
            return None
        raw_bytes = gzip.decompress(blob["raw_csv_gz"])
        cur_bytes = gzip.decompress(blob["current_csv_gz"])
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 3)
        return dict(meta), raw_bytes, cur_bytes, elapsed_ms

    def delete_dataset(self, dataset_id: str) -> bool:
        with self.transaction() as conn:
            cur = conn.execute("DELETE FROM datasets WHERE id = ?", (dataset_id,))
            return cur.rowcount > 0

    def log_pipeline_run(
        self, dataset_id: str, stage: str, duration_ms: float, summary: Dict[str, Any]
    ) -> float:
        t0 = time.perf_counter()
        with self.transaction() as conn:
            conn.execute(
                """
                INSERT INTO pipeline_runs (dataset_id, stage, created_at, duration_ms, summary_json)
                VALUES (?, ?, ?, ?, ?)
                """,
                (dataset_id, stage, time.time(), duration_ms, json.dumps(summary)),
            )
        return round((time.perf_counter() - t0) * 1000.0, 3)

    def save_model_benchmark(
        self,
        dataset_id: str,
        model_type: str,
        target_col: str,
        features: List[str],
        r2_score: float,
        adj_r2_score: float,
        rmse: float,
        mae: float,
        duration_ms: float,
    ) -> float:
        t0 = time.perf_counter()
        with self.transaction() as conn:
            conn.execute(
                """
                INSERT INTO model_benchmarks
                (dataset_id, created_at, model_type, target_col, features_json, r2_score, adj_r2_score, rmse, mae, duration_ms)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    dataset_id,
                    time.time(),
                    model_type,
                    target_col,
                    json.dumps(features),
                    r2_score,
                    adj_r2_score,
                    rmse,
                    mae,
                    duration_ms,
                ),
            )
        return round((time.perf_counter() - t0) * 1000.0, 3)

    def get_dashboard_stats(self, limit: int = 20) -> Dict[str, Any]:
        t0 = time.perf_counter()
        conn = self._get_conn()
        datasets = [
            dict(r)
            for r in conn.execute(
                """
                SELECT id, filename, file_format, uploaded_at, raw_rows, raw_cols, missing_count,
                       duplicate_count, health_score, status
                FROM datasets
                ORDER BY uploaded_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        ]
        benchmarks = [
            dict(r)
            for r in conn.execute(
                """
                SELECT b.id, b.dataset_id, d.filename, b.created_at, b.model_type,
                       b.target_col, b.features_json, b.r2_score, b.adj_r2_score,
                       b.rmse, b.mae, b.duration_ms
                FROM model_benchmarks b
                JOIN datasets d ON d.id = b.dataset_id
                ORDER BY b.created_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        ]
        runs = [
            dict(r)
            for r in conn.execute(
                """
                SELECT p.id, p.dataset_id, d.filename, p.stage, p.created_at, p.duration_ms
                FROM pipeline_runs p
                JOIN datasets d ON d.id = p.dataset_id
                ORDER BY p.created_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        ]
        counts = conn.execute(
            """
            SELECT
                (SELECT COUNT(*) FROM datasets) AS total_datasets,
                (SELECT COUNT(*) FROM pipeline_runs) AS total_runs,
                (SELECT COUNT(*) FROM model_benchmarks) AS total_models
            """
        ).fetchone()
        query_ms = round((time.perf_counter() - t0) * 1000.0, 3)

        for b in benchmarks:
            b["features"] = json.loads(b.pop("features_json"))

        return {
            "engine": "SQLite 3 (WAL + mmap + gzip blobs + indexed)",
            "query_ms": query_ms,
            "totals": dict(counts) if counts else {"total_datasets": 0, "total_runs": 0, "total_models": 0},
            "recent_datasets": datasets,
            "recent_benchmarks": benchmarks,
            "recent_runs": runs,
        }
