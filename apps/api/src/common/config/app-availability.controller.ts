import { Controller, Get, Header } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { PublicAppAvailabilityDto } from "@mentor/types";
import { Public } from "../auth/public.decorator";
import { AppAvailabilityService } from "./app-availability.service";

@Public()
@ApiTags("app")
@Controller("app")
export class AppAvailabilityController {
  constructor(private readonly availability: AppAvailabilityService) {}

  @Get("availability")
  @Header("Cache-Control", "no-store")
  get(): Promise<PublicAppAvailabilityDto> {
    return this.availability.get();
  }
}
