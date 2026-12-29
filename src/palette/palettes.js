/**
 * bg: ground / dim: structure / base: body / bright: peak
 * accent: the one colour that carries meaning / alert: rare events
 */
export const PALETTES = [
  { id: 'phosphor', name: 'PHOSPHOR', bg: '#070b06', dim: '#263a20', base: '#7fae63', bright: '#dff5bd', accent: '#f0a63a', alert: '#ff5a36' },
  { id: 'industrial', name: 'INDUSTRIAL', bg: '#0f0e0d', dim: '#3a3630', base: '#a49c8d', bright: '#f3ecdd', accent: '#e8531f', alert: '#f5c518' },
  { id: 'cybernetic', name: 'CYBERNETIC', bg: '#060a10', dim: '#1d3142', base: '#6f9fb2', bright: '#e8f7fa', accent: '#ef4468', alert: '#f4ee5a' },
  { id: 'corrupted', name: 'CORRUPTED', bg: '#0c060b', dim: '#43163a', base: '#c4407f', bright: '#f6eaff', accent: '#3be8bd', alert: '#effc3f' },
];

export const ROLES = ['bg', 'dim', 'base', 'bright', 'accent', 'alert'];
