import React, { useRef, useState, useEffect, useLayoutEffect } from 'react';
import { View, Animated, PanResponder } from 'react-native';

// Pages side by side. They follow the finger exactly, then settle like an iPhone page.
// header sits above and stays still, but sliding on it turns the page too.
// x is how far the row of pages has moved. The buttons on top use the same number, so they move together.
// last: the last page a swipe can reach (pages after it are opened another way).
export default function Pager({ x, width, index, shown, blocked, onGrab, onIndex, moving, header, last, children }) {
  const pages = React.Children.toArray(children);
  const L = useRef({});
  L.current = { width, index, shown, blocked, onGrab, onIndex, last: last != null ? last : pages.length - 1 };
  const aim = useRef(index); // the page it is on, or on its way to
  const now = useRef(0);
  const base = useRef(0);
  const wasShown = useRef(shown);

  const settle = (i, velocity) => {
    aim.current = i;
    moving.current = true;
    x.stopAnimation();
    Animated.spring(x, {
      toValue: -i * L.current.width,
      velocity: velocity || 0,
      stiffness: 260,
      damping: 32,
      mass: 1,
      overshootClamping: true,
      restDisplacementThreshold: 0.5,
      restSpeedThreshold: 5,
      useNativeDriver: true,
    }).start(r => {
      if (r.finished && aim.current === i) moving.current = false;
    });
  };
  // Goes straight to a page. Any slide still running is stopped first, or it would carry on to the old page
  // (that left the screen blank when the tabs were tapped quickly).
  const jump = i => {
    aim.current = i;
    moving.current = false;
    x.stopAnimation();
    x.setValue(-i * L.current.width);
    now.current = -i * L.current.width;
  };
  const grabbing = useRef(false);

  useLayoutEffect(() => {
    const id = x.addListener(v => { now.current = v.value; });
    return () => x.removeListener(id);
  }, [x]);
  useLayoutEffect(() => {
    jump(aim.current);
  }, [width]);
  useLayoutEffect(() => {
    const was = wasShown.current;
    wasShown.current = shown;
    if (aim.current === index) {
      // Already aimed here: make sure the row really is there (a stopped slide can leave it between pages).
      if (!grabbing.current && !moving.current && Math.abs(now.current + index * L.current.width) > 1) jump(index);
      return;
    }
    // Pages past the last swipe page (Audio) are opened from the bottom tabs: switch straight to and from them.
    const far = index > L.current.last || aim.current > L.current.last;
    if (was && shown && !far) settle(index);
    else jump(index);
  }, [index, shown]);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => L.current.shown && g.numberActiveTouches < 2 && Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5 && !L.current.blocked(),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        grabbing.current = true;
        moving.current = true;
        x.stopAnimation();
        base.current = now.current;
        L.current.onGrab();
      },
      onPanResponderMove: (_e, g) => {
        const min = -L.current.last * L.current.width;
        const to = base.current + g.dx;
        // Past the first or last page it gives a little and pulls back.
        x.setValue(to > 0 ? to * 0.3 : to < min ? min + (to - min) * 0.3 : to);
      },
      onPanResponderRelease: (_e, g) => {
        grabbing.current = false;
        const from = aim.current;
        const at = -now.current / L.current.width;
        let i = Math.abs(at - from) > 0.35 ? from + Math.sign(at - from) : from;
        // A quick flick turns the page even when it is short. Flicking back cancels.
        if (Math.abs(g.vx) > 0.25) i = g.vx < 0 ? Math.ceil(at) : Math.floor(at);
        i = Math.max(0, from - 1, Math.min(L.current.last, from + 1, i));
        settle(i, Math.max(-5, Math.min(5, g.vx)) * 1000);
        if (i !== L.current.index) requestAnimationFrame(() => L.current.onIndex(i));
      },
      onPanResponderTerminate: () => {
        grabbing.current = false;
        settle(aim.current);
      },
    })
  ).current;

  return (
    <View style={{ flex: 1 }} {...pan.panHandlers}>
      {header}
      <View style={shown ? { flex: 1, overflow: 'hidden' } : { display: 'none' }}>
      <Animated.View style={{ flex: 1, flexDirection: 'row', width: width * pages.length, transform: [{ translateX: x }] }}>
        {pages.map((c, i) => (
          <View key={i} style={i > (last != null ? last : pages.length - 1) && i !== index ? { width, opacity: 0 } : { width }} accessibilityElementsHidden={i !== index} importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}>{c}</View>
        ))}
      </Animated.View>
      </View>
    </View>
  );
}

// Keeps a page that is out of sight as it was, and brings it up to date a moment after something changes.
// That way a tap only has to redraw the page you are looking at.
export function Hold({ live, awake, moving, children }) {
  const kept = useRef(children);
  const [, redraw] = useState(0);
  if (live) kept.current = children;
  useEffect(() => {
    if (live || !awake) return undefined;
    let t = null;
    const go = () => {
      if (moving.current) {
        t = setTimeout(go, 300);
        return;
      }
      kept.current = children;
      redraw(n => n + 1);
    };
    t = setTimeout(go, 400);
    return () => clearTimeout(t);
  }, [children, live, awake]);
  return kept.current;
}
