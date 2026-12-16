const MAP = {
  '#0c1220': '#f1f4f9',
  '#172133': '#ffffff',
  '#0c1423': '#e8edf5',
  '#0f1828': '#e6ebf3',
  '#111a2b': '#e3e9f2',
  '#1d2a40': '#d5dde9',
  '#2a3a52': '#c3cddb',
  '#17233a': '#ffffff',
  '#243b39': '#d6f0e8',
  '#1d2c44': '#d6e0f0',
  '#3a4659': '#c9d2df',
  '#4a5a78': '#b5c0d1',
  '#f5f7fb': '#1a2233',
  '#edf1f8': '#1f2937',
  '#f2f6ff': '#1a2233',
  '#d8e2f1': '#2d3a4f',
  '#b8c5d8': '#4a5a72',
  '#a7b5c8': '#4f5f77',
  '#95a5bc': '#5a6a82',
  '#92a2b9': '#5a6a82',
  '#7e8ca1': '#6b7a90',
  '#8693a8': '#6b7a90',
  '#6f7f98': '#8a97ab',
  '#5b6a82': '#8a97ab',
  '#78e2c3': '#14866a',
  '#ffd180': '#b7791f',
  '#ff9797': '#c53030',
  '#7ab8ff': '#2563b0',
  '#ff6b6b': '#d32f2f',
  '#b6afff': '#5b4fd1',
  '#f2a6e8': '#b5379f',
  '#10241f': '#ffffff',
  '#0b1220': '#ffffff',
  '#252e40': '#ffffff',
  '#1b2230': '#eef2f8',
  '#9fb0c8': '#5a6a82',
  '#6b7a93': '#66758c',
  '#c3a6ff': '#7c4fd0',
  '#ffb870': '#b8651b',
  '#1f3a36': '#d6f0e8',
  '#10151f': '#dfe6f0',
  '#6b7f9e': '#a9b6c9',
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
