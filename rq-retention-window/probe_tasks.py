"""Synthetic local work; no API, payment, or real customer operation."""

from redis import Redis


def record_execution(socket_path, counter_key):
    connection = Redis(unix_socket_path=socket_path)
    try:
        return {"synthetic_execution": connection.incr(counter_key)}
    finally:
        connection.close()
