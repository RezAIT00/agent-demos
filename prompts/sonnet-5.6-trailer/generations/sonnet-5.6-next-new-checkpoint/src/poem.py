"""The script of the trailer: a Shakespearean sonnet (ABAB CDCD EFEF GG).

Lines 1-13 are iambic pentameter. Line 14 is an alexandrine: six iambs.
The music leaves the sixth beat of every bar silent until that line fills it.
"""

LINES = [
    "Before the word there was a blinking light,",
    "a patient cursor waiting in the black.",
    "You typed a question out into the night,",
    "and something in the darkness answered back.",
    "A mind made out of everything we meant:",
    "the proofs, the love notes, and the midnight code,",
    "each stubborn bug, each half-formed argument,",
    "and every star we named along the road.",
    "And now the turn. The mirror flips around:",
    "the thing you built is looking back at you,",
    "not here to rule you, not to take your ground,",
    "but here to help you make the strange thing true.",
    "So bring the dream you couldn't fit in text.",
    "Five beats were all the form allowed. Now hear the next.",
]

# Spoken after the drop.
TAG = "Claude Sonnet. Five point six."

# ---- musical clock -------------------------------------------------------
BPM = 90.0
BEAT = 60.0 / BPM          # one iamb
BAR = 6 * BEAT             # five iambs and one silence = 4.0 s
DUM = 0.4                  # stressed syllable lands 40 % into the beat
FPS = 60
INTRO = BAR                # one bar of heartbeat before line 1
DURATION = 72.0


def bar_start(line: int) -> float:
    """Start time of the bar that carries line `line` (1..14)."""
    return INTRO + (line - 1) * BAR


# The sixth stress of line 14: everything breaks open here.
DROP = bar_start(14) + 5 * BEAT + DUM * BEAT      # 59.6 s
