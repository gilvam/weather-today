import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { WeatherReportDto } from './models/weather-report.dto';

@Injectable({
	providedIn: 'root',
})
export class HttpWeatherService {
	private readonly http = inject(HttpClient);

	get(city: string): Observable<WeatherReportDto> {
		const params = new HttpParams().set('city', city.trim());

		return this.http
			.get<WeatherReportDto>('/weather', { params })
			.pipe(map((it) => WeatherReportDto.execute(it)));
	}
}
