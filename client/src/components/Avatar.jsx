const COLORS = ['#0e9f8e', '#e4572e', '#3b5bdb', '#b5179e', '#c77d0a', '#2b8a3e', '#7048e8'];

// Initials on a colour derived from the name, so the same person always looks the same.
export default function Avatar({ name = '?', size = 36 }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const hash = [...name].reduce((h, c) => h + c.charCodeAt(0), 0);
  return (
    <span className="avatar" title={name} style={{ width: size, height: size, fontSize: size * 0.4, background: COLORS[hash % COLORS.length] }}>
      {initials}
    </span>
  );
}
