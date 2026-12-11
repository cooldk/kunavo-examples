"""Record native callback order and state after a synthetic callback exception."""

import importlib.metadata
import json

from transitions import Machine


class FixtureFailure(Exception):
    pass


checks = []


def check(label, condition):
    if not condition:
        raise AssertionError(label)
    checks.append(label)


class Model:
    def __init__(self, failing_phase):
        self.failing_phase = failing_phase
        self.trace = []
        self.synthetic_effects = []
        self.finalized = []

    def phase(self, name, event):
        self.trace.append({"callback": name, "state": self.state})
        # A deliberately synthetic mutation before a possible exception.
        self.synthetic_effects.append(name)
        if self.failing_phase == name:
            raise FixtureFailure(name)

    def before(self, event):
        self.phase("before", event)

    def exiting(self, event):
        self.phase("on_exit", event)

    def entering(self, event):
        self.phase("on_enter", event)

    def after(self, event):
        self.phase("after", event)

    def finalized_event(self, event):
        self.finalized.append({"model_state": self.state, "event_state": event.state.name,
                               "error_type": type(event.error).__name__ if event.error else None,
                               "result": event.result})


def run_case(failing_phase):
    model = Model(failing_phase)
    Machine(model=model, states=[{"name": "ready", "on_exit": "exiting"},
                                 {"name": "submitted", "on_enter": "entering"}],
            initial="ready", auto_transitions=False, send_event=True, queued=False,
            finalize_event="finalized_event",
            transitions=[{"trigger": "submit", "source": "ready", "dest": "submitted",
                          "before": "before", "after": "after"}])
    returned = None
    error_type = None
    try:
        returned = model.submit()
    except FixtureFailure as error:
        error_type = type(error).__name__
    phases = ["before", "on_exit", "on_enter", "after"]
    expected_phases = phases if failing_phase is None else phases[:phases.index(failing_phase) + 1]
    expected_state = "ready" if failing_phase in ["before", "on_exit"] else "submitted"
    label = failing_phase or "success"
    check(label + ": callback sequence stops at failure", [row["callback"] for row in model.trace] == expected_phases)
    check(label + ": native final state matches phase boundary", model.state == expected_state)
    check(label + ": synthetic callback mutations were not rolled back", model.synthetic_effects == expected_phases)
    check(label + ": finalizer ran once", len(model.finalized) == 1)
    check(label + ": finalizer observed current model state", model.finalized[0]["model_state"] == expected_state)
    check(label + ": finalizer observed the same failure type", model.finalized[0]["error_type"] == error_type)
    check(label + ": outward return/exception is explicit",
          (returned is True and error_type is None) if failing_phase is None
          else (returned is None and error_type == "FixtureFailure"))
    return {"fail_at": failing_phase, "callback_trace": model.trace,
            "model_state": model.state, "synthetic_mutations_retained": model.synthetic_effects,
            "trigger_return": returned, "trigger_exception": error_type,
            "finalize_event": model.finalized[0]}


def main():
    rows = [run_case(phase) for phase in [None, "before", "on_exit", "on_enter", "after"]]
    print(json.dumps({
        "transitions": importlib.metadata.version("transitions"),
        "scope": "Five synchronous Machine fixtures; local list mutations, no task submission or network.",
        "cases": rows, "checks_passed": len(checks), "checks": checks,
    }, indent=2))


if __name__ == "__main__":
    main()
