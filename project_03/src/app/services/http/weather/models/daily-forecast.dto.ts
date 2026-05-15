import { WeatherConditionDto } from './weather-condition.dto';
import { NoNull } from '../../../../_decorators/class.decorator';

@NoNull()
export class DailyForecastDto {
	constructor(
		public date = '',
		public minTemperature = 0,
		public maxTemperature = 0,
		public precipitationProbability = 0,
		public uvIndexMax = 0,
		public condition = new WeatherConditionDto(),
	) {}

	static executeArray(items: Partial<DailyForecastDto>[] = []): DailyForecastDto[] {
		return (items ?? []).map(
			(i) =>
				new this(
					i.date,
					i.minTemperature,
					i.maxTemperature,
					i.precipitationProbability,
					i.uvIndexMax,
					i.condition,
				),
		);
	}
}
