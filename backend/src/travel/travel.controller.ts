import { Controller, Post, Body } from '@nestjs/common';
import { TravelService } from './travel.service';
import { TravelChatDto } from './dto/travel.dto';

@Controller('travel')
export class TravelController {
  constructor(private readonly travelService: TravelService) {}

  @Post()
  create(@Body() travelDto: TravelChatDto) {
    return this.travelService.process(travelDto);
  }
}
