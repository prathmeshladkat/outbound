"""Conservative local playback evidence; no carrier playback acknowledgement."""
class TerminationState:
    def __init__(self):
        self.reset()
    def reset(self):
        self.pending = self.response = self.response_end = False
        self.tts_started = self.tts_stopped = self.bot_started = self.bot_stopped = False
        self.audio = False
    def request(self):
        if self.pending:
            return False
        self.reset()
        self.pending = True
        return True
    def observe(self, event):
        if not self.pending:
            return
        if event == 'interrupt':
            self.reset()
        elif event == 'response_start':
            self.response = True
            self.response_end = self.tts_started = self.tts_stopped = False
            self.bot_started = self.bot_stopped = self.audio = False
        elif self.response:
            if event == 'response_end': self.response_end = True
            elif event == 'tts_start':
                self.tts_started = True
                self.tts_stopped = self.bot_stopped = False
            elif event == 'tts_stop' and self.tts_started: self.tts_stopped = True
            elif event == 'audio' and self.tts_started: self.audio = True
            elif event == 'bot_start':
                self.bot_started = True
                self.bot_stopped = False
            elif event == 'bot_stop' and self.bot_started: self.bot_stopped = True
    @property
    def ready(self):
        return all((self.pending,self.response,self.response_end,self.tts_started,
                    self.tts_stopped,self.audio,self.bot_started,self.bot_stopped))
