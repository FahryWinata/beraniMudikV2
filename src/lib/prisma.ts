import { PrismaClient } from './generated-prisma';

const getDatabaseUrl = () => {
  return (
    process.env.DATABASE_URL ||
    process.env.DIRECT_URL ||
    'postgresql://postgres:03oktober2000@localhost:5432/berani_mudik?schema=public'
  );
};

const prismaClientSingleton = () => {
  const url = getDatabaseUrl();
  return new PrismaClient({
    datasources: {
      db: {
        url,
      },
    },
  });
};

type PrismaClientSingleton = ReturnType<typeof prismaClientSingleton>;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined;
};

function getPrismaClient(): PrismaClientSingleton {
  if (!globalForPrisma.prisma || !(globalForPrisma.prisma as any).adminUser) {
    globalForPrisma.prisma = prismaClientSingleton();
  }
  return globalForPrisma.prisma;
}

export const prisma: PrismaClientSingleton = new Proxy({} as PrismaClientSingleton, {
  get(_target, prop) {
    const client = getPrismaClient();
    const val = (client as any)[prop];
    if (typeof val === 'function') {
      return val.bind(client);
    }
    return val;
  },
});

if (process.env.NODE_ENV !== 'production') {
  getPrismaClient();
}
