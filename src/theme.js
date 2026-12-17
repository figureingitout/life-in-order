const MAP = {
  '#26282c': '#f1f4f9',
  '#36393f': '#ffffff',
  '#1d1f23': '#e8edf5',
  '#2c2e33': '#e6ebf3',
  '#222428': '#e3e9f2',
  '#42464d': '#d5dde9',
  '#585d66': '#c3cddb',
  '#36393e': '#ffffff',
  '#345249': '#d6f0e8',
  '#3d4148': '#d6e0f0',
  '#595e67': '#c9d2df',
  '#5a5f68': '#b5c0d1',
  '#f5f7fb': '#1a2233',
  '#edf1f8': '#1f2937',
  '#f2f6ff': '#1a2233',
  '#d8e2f1': '#2d3a4f',
  '#d2d6dc': '#4a5a72',
  '#b8bec7': '#4f5f77',
  '#b4bac3': '#5a6a82',
  '#b3b9c2': '#5a6a82',
  '#b1b7c0': '#6b7a90',
  '#b2b8c1': '#6b7a90',
  '#b0b6bf': '#8a97ab',
  '#aeb4bd': '#8a97ab',
  '#78e2c3': '#14866a',
  '#ffd180': '#b7791f',
  '#ff9797': '#c53030',
  '#7ab8ff': '#2563b0',
  '#ff8a8a': '#d32f2f',
  '#b6afff': '#5b4fd1',
  '#f2a6e8': '#b5379f',
  '#10241f': '#ffffff',
  '#26282d': '#ffffff',
  '#373a40': '#ffffff',
  '#1e2023': '#eef2f8',
  '#b5bbc4': '#5a6a82',
  '#afb5be': '#66758c',
  '#c3a6ff': '#7c4fd0',
  '#ffb870': '#b8651b',
  '#345248': '#d6f0e8',
  '#1d1f22': '#dfe6f0',
  '#8a9099': '#a9b6c9',
};

const STYLE_KEYS = {
  color: 1,
  backgroundColor: 1,
  borderColor: 1,
  borderLeftColor: 1,
  borderRightColor: 1,
  borderTopColor: 1,
  borderBottomColor: 1,
  tintColor: 1,
  textDecorationColor: 1,
};
const PROP_KEYS = ['color', 'placeholderTextColor', 'tintColor', 'selectionColor'];
const STYLE_PROPS = ['style', 'contentContainerStyle'];

let light = false;

export const setThemeMode = m => {
  light = m === 'light';
};
export const isLightMode = () => light;

const mapColor = c => {
  if (typeof c !== 'string') return c;
  const k = c.toLowerCase();
  if (MAP[k]) return MAP[k];
  if (k.length === 9 && MAP[k.slice(0, 7)]) return MAP[k.slice(0, 7)] + k.slice(7);
  return c;
};

const mapStyle = st => {
  if (!st || typeof st !== 'object') return st;
  if (Array.isArray(st)) {
    let changed = false;
    const out = st.map(x => {
      const y = mapStyle(x);
      if (y !== x) changed = true;
      return y;
    });
    return changed ? out : st;
  }
  let out = null;
  for (const k in st) {
    if (STYLE_KEYS[k]) {
      const v = mapColor(st[k]);
      if (v !== st[k]) {
        if (!out) out = { ...st };
        out[k] = v;
      }
    }
  }
  return out || st;
};

const mapProps = props => {
  if (!props || typeof props !== 'object') return props;
  let out = null;
  const set = (k, v) => {
    if (!out) out = { ...props };
    out[k] = v;
  };
  STYLE_PROPS.forEach(k => {
    if (props[k]) {
      const m = mapStyle(props[k]);
      if (m !== props[k]) set(k, m);
    }
  });
  PROP_KEYS.forEach(k => {
    if (typeof props[k] === 'string') {
      const v = mapColor(props[k]);
      if (v !== props[k]) set(k, v);
    }
  });
  if (props.keyboardAppearance === 'dark') set('keyboardAppearance', 'light');
  if (props.barStyle === 'light-content') set('barStyle', 'dark-content');
  return out || props;
};

const wrap = (mod, names) => {
  names.forEach(n => {
    const orig = mod && mod[n];
    if (typeof orig !== 'function' || orig.__themed) return;
    const f = function (type, props, ...rest) {
      return orig.call(this, type, light ? mapProps(props) : props, ...rest);
    };
    f.__themed = true;
    try {
      mod[n] = f;
    } catch (e) {}
  });
};

try {
  wrap(require('react/jsx-runtime'), ['jsx', 'jsxs']);
} catch (e) {}
try {
  wrap(require('react/jsx-dev-runtime'), ['jsxDEV']);
} catch (e) {}
try {
  wrap(require('react'), ['createElement']);
} catch (e) {}
