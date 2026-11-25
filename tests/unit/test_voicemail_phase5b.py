import math
import random
import struct
import unittest
from app.voice.telephony.voicemail.beep import BeepDetector


def tone(f=1000, ms=400, rate=16000, amplitude=5000):
    return b''.join(struct.pack('<h', int(amplitude*math.sin(2*math.pi*f*i/rate))) for i in range(rate*ms//1000))


def silence(ms=80, rate=16000):
    return bytes(rate*ms//1000*2)


class BeepTests(unittest.TestCase):
    def test_tones(self):
        for rate in (8000,16000):
            for f in (450, 997, 1400, 1950):
                with self.subTest(rate=rate,f=f):
                    d=BeepDetector(rate)
                    self.assertFalse(d.feed(tone(f,rate=rate)))
                    self.assertTrue(d.feed(silence(rate=rate)))
                    self.assertFalse(d.feed(silence(rate=rate)))

    def test_fragmented(self):
        d=BeepDetector(); data=tone()+silence()
        self.assertEqual(sum(d.feed(data[i:i+319]) for i in range(0,len(data),319)),1)

    def test_short(self):
        self.assertFalse(BeepDetector().feed(tone(ms=80)+silence()))

    def test_long(self):
        self.assertFalse(BeepDetector().feed(tone(ms=1600)+silence()))

    def test_quiet(self):
        self.assertFalse(BeepDetector().feed(tone(amplitude=50)+silence()))

    def test_silence(self):
        self.assertFalse(BeepDetector().feed(silence(1000)))

    def test_noise(self):
        r=random.Random(42)
        data=b''.join(struct.pack('<h',r.randint(-5000,5000)) for _ in range(16000))
        self.assertFalse(BeepDetector().feed(data+silence()))

    def test_dual_tone(self):
        data=b''.join(struct.pack('<h',int(3000*(math.sin(2*math.pi*697*i/16000)+math.sin(2*math.pi*1209*i/16000)))) for i in range(6400))
        self.assertFalse(BeepDetector().feed(data+silence()))

    def test_reset(self):
        d=BeepDetector(); d.feed(tone()); d.reset()
        self.assertFalse(d.feed(silence()))

    def test_repeated(self):
        d=BeepDetector()
        for _ in range(2): self.assertTrue(d.feed(tone()+silence()))
