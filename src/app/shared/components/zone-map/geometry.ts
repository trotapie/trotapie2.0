import type {Vertex} from '../../../data/queries/destination-zones.service';

// Spherical area in square metres; subtract the origin to limit rounding on small lots.
export function areaMeters(points: Vertex[]) {
  if (points.length < 3) return 0;
  const rad = Math.PI / 180;
  const origin = Math.sin(points[0][0] * rad);
  let sum = 0;
  points.forEach(([lat, lng], i) => {
    const [nextLat, nextLng] = points[(i+1) % points.length];
    const delta = (nextLng - lng + 540) % 360 - 180;
    sum += delta * rad * (Math.sin(lat*rad) + Math.sin(nextLat*rad) - 2*origin);
  });
  return Math.abs(sum) * 6371008.8 ** 2 / 2;
}

function turn(a: Vertex, b: Vertex, c: Vertex) {
  return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
}

// Same inclusive boundary rule as public.zona_contiene.
export function containsPoint(points: Vertex[] | null, point: Vertex | null) {
  if (!point || !points || points.length < 3) return false;
  const [x,y] = point;
  let inside = false;
  let previous = points[points.length-1];
  for (const next of points) {
    const [a,b] = previous, [c,d] = next;
    if (overlaps(a,c,x,x) && overlaps(b,d,y,y) && Math.abs(turn(previous,next,point)) <= 1e-14) return true;
    if ((a>x) !== (c>x) && y < b+(d-b)*(x-a)/(c-a)) inside = !inside;
    previous = next;
  }
  return inside;
}

function overlaps(a: number, b: number, c: number, d: number) {
  return Math.max(Math.min(a,b), Math.min(c,d)) <= Math.min(Math.max(a,b), Math.max(c,d));
}

// Only compare edges of this ring. Different zones may overlap.
export function validContour(points: Vertex[]) {
  const n = points.length;
  if (n < 3 || n > 500 || new Set(points.map(String)).size !== n) return false;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i+1)%n];
    area += turn(points[0], a, b);
    for (let j = i+2; j < n; j++) {
      if (i === 0 && j === n-1) continue;
      const c = points[j], d = points[(j+1)%n];
      if (overlaps(a[0],b[0],c[0],d[0]) && overlaps(a[1],b[1],c[1],d[1])
        && turn(a,b,c)*turn(a,b,d) <= 0 && turn(c,d,a)*turn(c,d,b) <= 0) return false;
    }
  }
  return area !== 0;
}
