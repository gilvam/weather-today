import { NoNull } from '../../../../_decorators/class.decorator';

@NoNull()
export class WeatherCityDto {
	constructor(
		public name = '',
		public country = '',
		public admin1 = '',
		public latitude = 0,
		public longitude = 0,
		public timezone = '',
	) {}

	static execute(i: Partial<WeatherCityDto> = new this()): WeatherCityDto {
		return new WeatherCityDto(i.name, i.country, i.admin1, i.latitude, i.longitude, i.timezone);
	}
}
