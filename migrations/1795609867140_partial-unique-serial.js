// migrations/<ts>_partial-unique-serial.js
export const up = (pgm) => {
  pgm.dropConstraint('assets', 'assets_serial_number_unique');
  pgm.sql(`
    CREATE UNIQUE INDEX assets_serial_number_unique
      ON assets (serial_number)
      WHERE serial_number IS NOT NULL AND serial_number != ''
  `);
};

export const down = (pgm) => {
  pgm.sql('DROP INDEX IF EXISTS assets_serial_number_unique');
  pgm.addConstraint('assets', 'assets_serial_number_unique', { unique: 'serial_number' });
};