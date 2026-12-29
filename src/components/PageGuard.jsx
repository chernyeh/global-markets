import { Component } from "react";
import { FontScaleCtx } from "../context.js";
import { mayReopen, noteReopen } from "../reopen.js";
import { C, MONO, chipBtn } from "./macro/macroStyles.js";

// Around the open page: if it fails, the header and the other pages stay. A page whose code is
// missing loads the app afresh once by itself (src/reopen.js); after that, and for any other
// fault, it says so and leaves it to the reader. Opening another page clears it.
export default class PageGuard extends Component {
  static contextType = FontScaleCtx;
  state = { view: this.props.view, error: null, stuck: false };
  static getDerivedStateFromError(error) { return { error }; }
  static getDerivedStateFromProps({ view }, s) { return view === s.view ? null : { view, error: null, stuck: false }; }
  componentDidCatch(error) {
    if (error?.missing && mayReopen(this.props.view)) location.reload();
    else this.setState({ stuck: true });
  }
  render() {
    const { error, stuck } = this.state, { view, waiting, children } = this.props, fontSize = 11 * this.context;
    if (!error) return children;
    if (!stuck) return waiting;
    return (
      <div role="alert" style={{ padding: "48px 24px", textAlign: "center" }}>
        <p style={{ margin: "0 0 14px", fontFamily: MONO, fontSize, lineHeight: 1.6, color: C.ink }}>{error.missing ? "This page did not load. Wait half a minute, then load it again." : `This page hit an error: ${String(error.message || error).slice(0, 160)}`}</p>
        <button type="button" className="gm-tap" onClick={() => { noteReopen(view); location.reload(); }} style={{ ...chipBtn(false), fontSize, padding: "0 16px", color: C.red }}>⟳ load again</button>
      </div>
    );
  }
}
