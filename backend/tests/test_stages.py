from accountable import stages


def test_order_and_usual_probabilities():
    assert stages.STAGES == ("new", "qualified", "proposal", "negotiation", "won", "lost")
    assert [stages.USUAL_PROBABILITY[s] for s in stages.STAGES] == [5, 20, 40, 70, 100, 0]


def test_open_and_closed():
    assert stages.OPEN == ("new", "qualified", "proposal", "negotiation")
    assert stages.CLOSED == ("won", "lost")
    assert stages.is_open("negotiation")
    assert not stages.is_open("won")
    assert not stages.is_open("lost")


def test_furthest_never_lowers():
    assert stages.furthest("new", "proposal") == "proposal"
    assert stages.furthest("proposal", "qualified") == "proposal"
    assert stages.furthest("negotiation", "new") == "negotiation"
    assert stages.furthest("negotiation", "won") == "won"
    assert stages.furthest("won", "qualified") == "won"


def test_lost_does_not_count():
    assert stages.furthest("proposal", "lost") == "proposal"
    assert stages.furthest("new", "lost") == "new"
    assert stages.initial_furthest("lost") == "new"
    assert stages.initial_furthest("won") == "won"


def test_moved_text():
    assert stages.moved_text("proposal", "negotiation") == "Moved from Proposal to Negotiation"
