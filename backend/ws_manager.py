from fastapi import WebSocket


class ConnectionManager:
    def __init__(self):
        self.active: dict[int, list[WebSocket]] = {}

    async def connect(self, session_id: int, websocket: WebSocket):
        await websocket.accept()
        self.active.setdefault(session_id, []).append(websocket)

    def disconnect(self, session_id: int, websocket: WebSocket):
        if session_id in self.active:
            self.active[session_id] = [ws for ws in self.active[session_id] if ws != websocket]
            if not self.active[session_id]:
                del self.active[session_id]

    async def broadcast(self, session_id: int, message: dict):
        for ws in self.active.get(session_id, []):
            await ws.send_json(message)


manager = ConnectionManager()
