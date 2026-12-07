import marimo

__generated_with = "0.26.1"
app = marimo.App()

with app.setup:
    import trace_store


@app.cell
def batch_parameter(trace_store):
    trace_store.calls.append("split.batch_parameter")
    batch_size = 2
    return (batch_size,)


@app.cell
def offset_parameter(trace_store):
    trace_store.calls.append("split.offset_parameter")
    offset = 1
    return (offset,)


@app.cell
def fixture_data(trace_store):
    trace_store.calls.append("split.fixture_data")
    values = [10, 20, 30, 40]
    return (values,)


@app.cell
def selection(batch_size, offset, trace_store, values):
    trace_store.calls.append("split.selection")
    selected = values[offset:offset + batch_size]
    return (selected,)


if __name__ == "__main__":
    app.run()
