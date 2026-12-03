"""AST-based read-only SQL guardrail using sqlglot."""

from __future__ import annotations

import sqlglot
from sqlglot import exp

# Statement root types allowed in analytical queries
_ALLOWED_ROOTS = (exp.Select, exp.Union, exp.Subquery)

# Disallowed expressions anywhere inside the AST
_BLOCKED_NODES = (
    exp.Insert,
    exp.Update,
    exp.Delete,
    exp.Drop,
    exp.Create,
    exp.Alter,
    exp.Command,
    exp.Copy,
    exp.Attach,
    exp.Detach,
    exp.Pragma,
    exp.Transaction,
    exp.Commit,
    exp.Rollback,
    exp.Merge,
    exp.Grant,
    exp.Revoke,
)


class UnsafeSQLError(ValueError):
    """Raised when SQL fails read-only AST validation."""


def validate_readonly_sql(sql: str, dialect: str = "duckdb", default_limit: int = 1000) -> str:
    """Validate that SQL is a single read-only SELECT/CTE query and enforce a row cap.

    Returns the normalized SQL string ready for safe execution.
    Raises UnsafeSQLError if the query is empty, multi-statement, invalid, or mutating.
    """
    cleaned = (sql or "").strip()
    if not cleaned:
        raise UnsafeSQLError("SQL query is empty.")

    try:
        parsed_list = sqlglot.parse(cleaned, read=dialect)
    except sqlglot.errors.ParseError as exc:
        raise UnsafeSQLError(f"Invalid SQL syntax: {exc}") from exc

    statements = [stmt for stmt in parsed_list if stmt is not None]
    if len(statements) != 1:
        raise UnsafeSQLError("Only a single SQL SELECT statement is allowed.")

    ast = statements[0]
    if not isinstance(ast, _ALLOWED_ROOTS):
        raise UnsafeSQLError(f"Only SELECT queries are permitted (got {type(ast).__name__}).")

    for node in ast.walk():
        if isinstance(node, _BLOCKED_NODES):
            raise UnsafeSQLError(f"Blocked SQL operation detected: {type(node).__name__}.")

    # Add a protective LIMIT on top-level SELECT if absent
    if isinstance(ast, exp.Select) and ast.args.get("limit") is None:
        ast = ast.limit(default_limit)

    return ast.sql(dialect=dialect)
