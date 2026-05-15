import { DailyForecastDto } from '../services/http/weather/models/daily-forecast.dto';
import { WeatherConditionDto } from '../services/http/weather/models/weather-condition.dto';
import { NoNull } from '../_decorators/class.decorator';

@NoNull()
export class ForecastRow extends DailyForecastDto {
	constructor(
		date = '',
		minTemperature = 0,
		maxTemperature = 0,
		precipitationProbability = 0,
		uvIndexMax = 0,
		condition = new WeatherConditionDto(),
		public weekday = '',
		public rangeStart = 0,
		public rangeWidth = 0,
	) {
		super(date, minTemperature, maxTemperature, precipitationProbability, uvIndexMax, condition);
	}
}
