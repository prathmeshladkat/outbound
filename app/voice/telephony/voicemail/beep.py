"""Streaming narrow-band tone candidate detector for mono PCM16 LE."""
import math
import struct


class BeepDetector:
    def __init__(self, sample_rate=16000):
        if sample_rate not in (8000, 16000):
            raise ValueError('expected 8 or 16 kHz PCM')
        self.rate = sample_rate
        self.n = sample_rate // 25  # 40 ms
        self.window = [0.5 - 0.5 * math.cos(2 * math.pi * i / (self.n - 1)) for i in range(self.n)]
        self.freqs = list(range(400, 2001, 25))
        self.coeffs = [2 * math.cos(2 * math.pi * f / sample_rate) for f in self.freqs]
        self.reset()

    def reset(self):
        self.buffer = bytearray()
        self.count = 0
        self.frequency = None

    def _tone(self, samples):
        mean = sum(samples) / self.n
        x = [(v - mean) * w for v, w in zip(samples, self.window)]
        energy = sum(v*v for v in x)
        if energy / self.n < 120**2:
            return None
        best, freq = 0, None
        for f, c in zip(self.freqs, self.coeffs):
            a = b = 0.0
            for v in x:
                a, b = v + c*a - b, a
            power = a*a + b*b - c*a*b
            if power > best:
                best, freq = power, f
        return freq if best / (self.n * energy) >= 0.25 else None

    def feed(self, pcm: bytes) -> bool:
        """True once per qualifying tone, after its trailing edge."""
        self.buffer.extend(pcm)
        detected = False
        size = self.n * 2
        while len(self.buffer) >= size:
            samples = struct.unpack('<' + 'h'*self.n, self.buffer[:size])
            del self.buffer[:size]
            freq = self._tone(samples)
            if freq is not None:
                if self.frequency is None or abs(freq-self.frequency) > 50:
                    self.count = 0
                self.frequency = freq
                self.count += 1
            else:
                if 5 <= self.count <= 30:
                    detected = True
                self.count = 0
                self.frequency = None
        return detected
