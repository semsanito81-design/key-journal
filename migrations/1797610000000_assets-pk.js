export const up = (pgm) => {
  pgm.addConstraint('assets', 'assets_pkey', {
    primaryKey: 'id',
  });
};

export const down = (pgm) => {
  pgm.dropConstraint('assets', 'assets_pkey');
};