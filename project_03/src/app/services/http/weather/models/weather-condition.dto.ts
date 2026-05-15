import { WeatherThemeEnum } from './weather-theme.enum';
import { NoNull } from '../../../../_decorators/class.decorator';

@NoNull()
export class WeatherConditionDto {
	constructor(
		public code = 0,
		public text = '',
		public icon = '',
		public theme = WeatherThemeEnum.CLEAR,
	) {}

	static execute(i: Partial<WeatherConditionDto> = new this()): WeatherConditionDto {
		return new this(i.code, i.text, i.icon, i.theme);
	}
}
