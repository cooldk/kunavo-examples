"""Executed under runtime.sb: positive loopback and OS-permission negative control."""
import json
import socket
import threading

server = socket.socket()
server.bind(('127.0.0.1', 0))
server.listen(1)
def accept():
    connection, _ = server.accept()
    connection.close()
thread = threading.Thread(target=accept)
thread.start()
connection = socket.create_connection(server.getsockname(), 2)
connection.close()
thread.join()
server.close()
try:
    connection = socket.create_connection(('192.0.2.1', 9), .5)
    connection.close()
    denied = False
except PermissionError:
    denied = True
# A timeout, unreachable-network error, or any other exception is not a pass.
assert denied, 'Sandbox unexpectedly allowed the non-loopback control connection'
print(json.dumps({'loopback_allowed': True, 'non_loopback_denied_by_os': denied}))
