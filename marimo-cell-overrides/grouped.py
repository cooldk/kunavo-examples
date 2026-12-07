import marimo

__generated_with = "0.26.1"
app = marimo.App()

with app.setup:
    import trace_store


@app.cell
def config(trace_store):
    trace_store.calls.append("grouped.config")
    batch_size = 2
    offset = 1
    return batch_size, offset


@app.cell
def fixture_data(trace_store):
    trace_store.calls.append("grouped.fixture_data")
    values = [10, 20, 30, 40]
    return (values,)


@app.cell
def selection(batch_size, offset, trace_store, values):
    trace_store.calls.append("grouped.selection")
    selected = values[offset:offset + batch_size]
    return (selected,)


if __name__ == "__main__":
    app.run()
