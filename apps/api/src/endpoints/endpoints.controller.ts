import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CreateEndpointDto } from './dto/create-endpoint.dto';
import { UpdateEndpointDto } from './dto/update-endpoint.dto';
import type { EndpointRecord } from './endpoint.types';
import { EndpointsService } from './endpoints.service';

@Controller('endpoints')
export class EndpointsController {
  constructor(private readonly endpoints: EndpointsService) {}

  @Get()
  findAll(): Promise<EndpointRecord[]> {
    return this.endpoints.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<EndpointRecord> {
    return this.endpoints.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateEndpointDto): Promise<EndpointRecord> {
    return this.endpoints.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateEndpointDto,
  ): Promise<EndpointRecord> {
    return this.endpoints.update(id, dto);
  }

  @Delete(':id')
  async remove(@Param('id') id: string): Promise<{ deleted: true }> {
    await this.endpoints.remove(id);
    return { deleted: true };
  }
}
