import { BadRequestException } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';
import { ParseYmPipe } from './expenses.dto';

describe('ExpensesController', () => {
  const user = { userId: 7 } as never;
  let service: jest.Mocked<
    Pick<
      ExpensesService,
      'list' | 'get' | 'put' | 'remove' | 'categories' | 'rename'
    >
  >;
  let controller: ExpensesController;

  beforeEach(() => {
    service = {
      list: jest.fn().mockResolvedValue([]),
      get: jest.fn().mockResolvedValue({}),
      put: jest.fn().mockResolvedValue({}),
      remove: jest.fn().mockResolvedValue(undefined),
      categories: jest.fn().mockResolvedValue([]),
      rename: jest.fn().mockResolvedValue({ moved: 1 }),
    };
    controller = new ExpensesController(service as unknown as ExpensesService);
  });

  it('is guarded by JwtAuthGuard', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      ExpensesController,
    ) as unknown[];
    expect(guards).toContain(JwtAuthGuard);
  });

  it('passes the signed-in user id to every service call', async () => {
    const body = { income: 1, totalSpending: 1, items: [] };
    await controller.list(user);
    await controller.get(user, '2026-10');
    await controller.put(user, '2026-10', body);
    await controller.remove(user, '2026-10');
    await controller.categories(user);
    await controller.rename(user, { from: 'a', to: 'b' });
    expect(service.list).toHaveBeenCalledWith(7);
    expect(service.get).toHaveBeenCalledWith(7, '2026-10');
    expect(service.put).toHaveBeenCalledWith(7, '2026-10', body);
    expect(service.remove).toHaveBeenCalledWith(7, '2026-10');
    expect(service.categories).toHaveBeenCalledWith(7);
    expect(service.rename).toHaveBeenCalledWith(7, 'a', 'b');
  });

  it('ParseYmPipe rejects a malformed month as 400 and passes a valid one', () => {
    const pipe = new ParseYmPipe();
    for (const bad of ['2026-13', '2026-1', '26-10', '2026-00', 'x'])
      expect(() => pipe.transform(bad)).toThrow(BadRequestException);
    expect(pipe.transform('2026-10')).toBe('2026-10');
  });

  it('every :ym route uses ParseYmPipe', () => {
    for (const method of ['get', 'put', 'remove'] as const) {
      const params = Reflect.getMetadata(
        '__routeArguments__',
        ExpensesController,
        method,
      ) as Record<string, { data?: string; pipes?: unknown[] }>;
      const ym = Object.values(params).find((p) => p.data === 'ym');
      expect(ym?.pipes).toContain(ParseYmPipe);
    }
  });
});
