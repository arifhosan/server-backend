import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { PutMonthDto, RenameCategoryDto } from './expenses.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const put = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: PutMonthDto });
const rename = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: RenameCategoryDto });

const valid = {
  income: 3425.86,
  totalSpending: 4113.34,
  note: 'x',
  items: [{ label: 'Flight', category: 'Travel', amount: -40 }],
};
const withItem = (patch: Record<string, unknown>) => ({
  ...valid,
  items: [{ ...valid.items[0], ...patch }],
});

describe('PutMonthDto', () => {
  it('accepts a valid month', async () => {
    await expect(put(valid)).resolves.toBeInstanceOf(PutMonthDto);
  });

  it('accepts a month without note and without items', async () => {
    await expect(
      put({ income: 0, totalSpending: 0, items: [] }),
    ).resolves.toBeDefined();
  });

  it.each([
    ['income -1', { ...valid, income: -1 }],
    ['income 1000001', { ...valid, income: 1000001 }],
    ['spending -1', { ...valid, totalSpending: -1 }],
    ['amount 0', withItem({ amount: 0 })],
    ['amount 1000001', withItem({ amount: 1000001 })],
    ['amount -1000001', withItem({ amount: -1000001 })],
    ['empty label', withItem({ label: '' })],
    ['blank label', withItem({ label: '   ' })],
    ['label of 101 chars', withItem({ label: 'x'.repeat(101) })],
    ['category of 51 chars', withItem({ category: 'x'.repeat(51) })],
    ['note of 501 chars', { ...valid, note: 'x'.repeat(501) }],
    ['201 items', { ...valid, items: Array(201).fill(valid.items[0]) }],
    ['extra property', { ...valid, foo: 1 }],
    ['extra item property', withItem({ foo: 1 })],
    ['amount as text', withItem({ amount: 'abc' })],
  ])('rejects %s', async (_name, body) => {
    await expect(put(body)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('trims label and category', async () => {
    const dto = (await put(
      withItem({ label: '  Flight  ', category: ' Travel ' }),
    )) as PutMonthDto;
    expect(dto.items[0]).toMatchObject({ label: 'Flight', category: 'Travel' });
  });
});

describe('RenameCategoryDto', () => {
  it('accepts and trims', async () => {
    await expect(
      rename({ from: ' Invest ', to: 'Investment' }),
    ).resolves.toEqual(
      expect.objectContaining({ from: 'Invest', to: 'Investment' }),
    );
  });

  it.each([
    ['empty to', { from: 'a', to: '' }],
    ['blank from', { from: '  ', to: 'b' }],
    ['to of 51 chars', { from: 'a', to: 'x'.repeat(51) }],
  ])('rejects %s', async (_name, body) => {
    await expect(rename(body)).rejects.toBeInstanceOf(BadRequestException);
  });
});
