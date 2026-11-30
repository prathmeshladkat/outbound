import asyncio
from loguru import logger

class AsyncEventSink:
    """One FIFO consumer per correlated stream; no I/O in emit."""
    def __init__(self, persist, capacity=1024):
        self.persist = persist
        self.queue = asyncio.Queue(maxsize=capacity)
        self.dropped = 0
        self.failed = 0
        self.closed = False
        self.worker = asyncio.create_task(self._run())

    def emit(self, event):
        if self.closed:
            raise RuntimeError('Event sink closed')
        try:
            self.queue.put_nowait(event)
        except asyncio.QueueFull:
            self.dropped += 1
            logger.error('Event queue full: {}', event.event_id)

    async def _run(self):
        while True:
            event = await self.queue.get()
            try:
                for attempt in range(3):
                    try:
                        await asyncio.wait_for(self.persist(event), timeout=10)
                        break
                    except Exception:
                        if attempt == 2:
                            self.failed += 1
                            logger.exception('Event persistence failed: {}', event.event_id)
                        else:
                            await asyncio.sleep(0.2 * (2 ** attempt))
            finally:
                self.queue.task_done()

    async def close(self, timeout=15):
        self.closed = True
        try:
            await asyncio.wait_for(self.queue.join(), timeout)
        except asyncio.TimeoutError:
            logger.error('Event drain timed out; pending={}', self.queue.qsize())
        finally:
            self.worker.cancel()
            await asyncio.gather(self.worker, return_exceptions=True)
        if self.failed or self.dropped:
            logger.error('Event sink losses: failed={} dropped={}', self.failed, self.dropped)
