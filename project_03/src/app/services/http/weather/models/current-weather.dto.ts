import { WeatherConditionDto } from './weather-condition.dto';
import { NoNull } from '../../../../_decorators/class.decorator';

@NoNull()
export class CurrentWeatherDto {
	constructor(
		public time = '',
		public temperature = 0,
		public apparentTemperature = 0,
		public humidity = 0,
		public windSpeed = 0,
		public uvIndex = 0,
		public precipitationProbability = 0,
		public condition = new WeatherConditionDto(),
		public isDay = false,
	) {}

	static execute(i: Partial<CurrentWeatherDto> = new this()): CurrentWeatherDto {
		return new this(
			i.time,
			i.temperature,
			i.apparentTemperature,
			i.humidity,
			i.windSpeed,
			i.uvIndex,
			i.precipitationProbability,
			WeatherConditionDto.execute(i.condition),
			i.isDay,
		);
	}
}
