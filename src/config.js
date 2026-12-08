export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://thepa:thepa@localhost:5432/thepa',
  jwtSecret: process.env.JWT_SECRET,
};
