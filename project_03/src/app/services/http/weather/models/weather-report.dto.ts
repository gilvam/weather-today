import { CurrentWeatherDto } from './current-weather.dto';
import { DailyForecastDto } from './daily-forecast.dto';
import { WeatherCityDto } from './weather-city.dto';
import { NoNull } from '../../../../_decorators/class.decorator';

@NoNull()
export class WeatherReportDto {
	constructor(
		public city = new WeatherCityDto(),
		public current = new CurrentWeatherDto(),
		public daily: DailyForecastDto[] = [],
	) {}

	static execute(item: Partial<WeatherReportDto> = new this()): WeatherReportDto {
		return new this(
			WeatherCityDto.execute(item.city),
			CurrentWeatherDto.execute(item.current),
			DailyForecastDto.executeArray(item.daily),
		);
	}
}
