"""Pipeline stages: order, names, usual probabilities, open and closed."""

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN = ("new", "qualified", "proposal", "negotiation")
CLOSED = ("won", "lost")
# The funnel and furthest_stage run from New to Won. Lost is never "further".
FUNNEL = ("new", "qualified", "proposal", "negotiation", "won")

NAMES = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

USUAL_PROBABILITY = {
    "new": 5,
    "qualified": 20,
    "proposal": 40,
    "negotiation": 70,
    "won": 100,
    "lost": 0,
}

RANK = {stage: index for index, stage in enumerate(STAGES)}


def is_open(stage: str) -> bool:
    return stage in OPEN


def furthest(current: str, new: str) -> str:
    """The further of two stages along New to Won. Lost never counts."""
    if new not in FUNNEL:
        return current
    if current not in FUNNEL:
        return new
    return new if RANK[new] > RANK[current] else current


def initial_furthest(stage: str) -> str:
    """furthest_stage for a deal created at this stage."""
    return stage if stage in FUNNEL else "new"


def moved_text(from_stage: str, to_stage: str) -> str:
    return f"Moved from {NAMES[from_stage]} to {NAMES[to_stage]}"
