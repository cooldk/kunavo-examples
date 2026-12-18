"""MIT © 2026 Kunavo. Measured OpenCode model lists, generated without live API keys."""
import json

import streamlit as st


SOURCE = "https://github.com/cooldk/kunavo-examples/tree/main/opencode-model-filters"
GUIDE = "https://kunavo.com/docs/integrations/opencode?utm_source=kunavo-examples&utm_medium=referral&utm_campaign=opencode_filter_1219"
UPSTREAM = "https://github.com/anomalyco/opencode/issues/49986"
NAMES = ["kunavo", "desk", "team"]
# Counts in the order above. See observed.jsonl and test_app.py in the source repository.
DATA = {
    "whitelist": ((2, 0, 1), (23, 0, 1)),
    "alias": ((16, 2, 1), (23, 2, 1)),
    "enable": ((0, 2, 0), (0, 2, 0)),
    "disable": ((0, 2, 1), (0, 2, 1)),
}
CASES = {
    "List two models with whitelist": "whitelist",
    "Move the two models to desk": "alias",
    "Enable only desk": "enable",
    "Hide kunavo and keep desk": "disable",
}
EXPLANATIONS = {
    "whitelist": "The whitelist reduced the gateway group to two in 1.x. In 2.x all 23 stayed visible. Choose the last option to keep both models and the team entry.",
    "alias": "Both names are visible. Moving the config to desk added a separate group. The fixture key still activated kunavo.",
    "enable": "Only desk remained in the three groups. This setting also removes team, the unrelated provider in our test.",
    "disable": "Both versions kept the two desk entries and team/demo-test. Existing references starting with kunavo/ need updating.",
}


def render(key):
    a, b = DATA[key]
    colors = ("#27786f", "#7061bd", "#bc651c")
    rows = ['<div style="padding:14px 16px;border:1px solid #909da866;border-radius:12px">']
    for version, counts in zip(("1.19.6", "2.6.4"), (a, b)):
        total = sum(counts)
        rows.append(f'<div style="display:flex;justify-content:space-between"><b>{version}</b>'
                    f'<b>{total} entries</b></div>')
        rows.append('<div aria-hidden="true" style="display:flex;gap:2px;margin:6px 0">')
        for count, color in zip((*counts, 26-total), (*colors, "#aab6c33b")):
            rows.extend([f'<div style="background:{color};flex:1;height:24px;border-radius:2px"></div>'] * count)
        rows.append('</div><div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:10px;font-size:14px">')
        for name, n, color in zip(NAMES, counts, colors):
            rows.append(f'<span><b style="color:{color}">■</b> {name} {n}</span>')
        rows.append('</div>')
    st.markdown("".join(rows) + "</div>", unsafe_allow_html=True)


def fragment(key):
    if key == "whitelist":
        return {"provider": {"kunavo": {"whitelist": ["claude-sonnet-5", "claude-haiku-5-5"]}}}
    if key == "enable":
        return {"enabled_providers": ["desk"]}
    if key == "disable":
        return {"disabled_providers": ["kunavo"]}
    return {"small_model": "desk/claude-haiku-5-5"}


def main():
    st.set_page_config(page_title="OpenCode model lists", page_icon="🔎")
    st.caption("An independent experiment by Kunavo’s operator, built with Codex.")
    st.title("OpenCode model filters")
    st.write("We listed two gateway models and one from a separate team. Why did the total jump from 3 to 24?")
    choice = st.selectbox("Choose a configuration", list(CASES))
    key = CASES[choice]
    render(key)
    st.write(EXPLANATIONS[key])
    with st.expander("See the configuration change"):
        if key == "whitelist":
            st.write("Add the list to the existing provider block. Keep its model definitions.")
        else:
            st.write("First rename provider.kunavo to provider.desk, keeping both model definitions. Update small_model to desk/claude-haiku-5-5.")
        st.code(json.dumps(fragment(key), indent=2), language="json")
        st.caption("Fragment only. These experiments use legacy settings, several of which are deprecated in 2.x. Test a copy of your config before migrating.")
    st.caption("These counts cover three groups. Other built-in providers are excluded. The same model ID may appear twice. Visibility does not determine access or billing.")
    st.markdown(f"[Replay the eight tests]({SOURCE}) · [OpenCode discussion]({UPSTREAM}) · [Kunavo setup]({GUIDE})")
    st.caption("Recorded 19 Dec 2026 on macOS arm64 with isolated profiles and a placeholder key. This viewer never calls an AI provider.")


if __name__ == "__main__":
    main()
