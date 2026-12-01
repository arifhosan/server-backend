import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser } from '../../common/auth/auth.types';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { ParseYmPipe, PutMonthDto, RenameCategoryDto } from './expenses.dto';
import { ExpensesService } from './expenses.service';
import { CategoryOut, MonthOut } from './expenses.types';

@Controller('expenses')
@UseGuards(JwtAuthGuard)
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get('months')
  list(@CurrentUser() user: AuthenticatedUser): Promise<MonthOut[]> {
    return this.expenses.list(user.userId);
  }

  @Get('months/:ym')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('ym', ParseYmPipe) ym: string,
  ): Promise<MonthOut> {
    return this.expenses.get(user.userId, ym);
  }

  @Put('months/:ym')
  put(
    @CurrentUser() user: AuthenticatedUser,
    @Param('ym', ParseYmPipe) ym: string,
    @Body() body: PutMonthDto,
  ): Promise<MonthOut> {
    return this.expenses.put(user.userId, ym, body);
  }

  @Delete('months/:ym')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('ym', ParseYmPipe) ym: string,
  ): Promise<void> {
    return this.expenses.remove(user.userId, ym);
  }

  @Get('categories')
  categories(@CurrentUser() user: AuthenticatedUser): Promise<CategoryOut[]> {
    return this.expenses.categories(user.userId);
  }

  @Post('categories/rename')
  @HttpCode(200)
  rename(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: RenameCategoryDto,
  ): Promise<{ moved: number }> {
    return this.expenses.rename(user.userId, body.from, body.to);
  }
}
