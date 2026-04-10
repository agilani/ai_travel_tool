import { Injectable } from '@nestjs/common';
import { TravelChatDto } from './dto/travel.dto';
import 'dotenv/config';
import OpenAi from 'openai';
import axios from 'axios';
import { ChatMessage } from './interface/chatMessage';
import { ChatCompletionTool } from 'openai/resources/chat/completions/completions.mjs';
import { Airport } from './interface/airport';
import { CountryInfo } from './interface/country';

@Injectable()
export class TravelService {
  openAiApiPath = process.env.OLLAMA_API_PATHOPENAI_API_KEY
    ? `http://${process.env.OLLAMA_API_PATH}/v1`
    : undefined;

  openAiApiKey = process.env.OPENAI_API_KEY;

  airportApiPath = process.env.AIRPORTS_API;
  countriesApiPath = process.env.COUNTRIES_API;

  model = process.env.MODEL || 'gpt-4.1-mini';

  openAiClient = new OpenAi({
    apiKey: this.openAiApiKey,
  });

  getAirportInfoByCityFunction = {
    name: 'getAirportInfo',
    description: 'Get the details of airport for the destination city.',
    parameters: {
      type: 'object',
      properties: {
        city: {
          type: 'string',
          description: 'The city that the customer wants to travel to',
        },
      },
      required: ['city'],
      additionalProperties: false,
    },
  };

  getCountryInfoFunction = {
    name: 'getAirportInfo',
    description: 'Get the details of country for the given country.',
    parameters: {
      type: 'object',
      properties: {
        country: {
          type: 'string',
          description: 'The country for which to get information',
        },
      },
      required: ['country'],
      additionalProperties: false,
    },
  };

  tools: ChatCompletionTool[] = [
    { type: 'function', function: this.getAirportInfoByCityFunction },
    { type: 'function', function: this.getCountryInfoFunction },
  ];

  prepareMessage = (travelDto: TravelChatDto): ChatMessage[] => {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content:
          'You are a helpful travel assistant called DesitantionAI that provides information about country when given a city name.' +
          'Give short and concise answers. If you do not know the answer, say you do not know. Do not make up answers.' +
          'You should answer in normal text as well as in json format. The JSON output should be after two lines of the text contents.' +
          'The json format should be in the following format: {"country": "country name", "airport": "airport name"}.' +
          'The country name should be the country where the city is located and the airport name should be the name of the airport in that city.' +
          'If there are multiple airports in that city, you can choose any one of them.',
      },
      ...(travelDto.history && travelDto.history.length > 0
        ? travelDto.history.map((item: ChatMessage) => ({
            role: item.role,
            content: item.content,
          }))
        : []),
      {
        role: 'user',
        content: travelDto.message,
      },
    ];
    return messages;
  };

  async process(travelChatDto: TravelChatDto) {
    console.log('Received message:', travelChatDto.message);
    console.log(
      'Message history:',
      travelChatDto.history ? travelChatDto.history : 'No history',
    );

    const prompt = this.prepareMessage(travelChatDto);

    console.log('Prepared prompt for OpenAI:', prompt);

    let answer = await this.openAiClient.chat.completions.create({
      model: this.model,
      messages: prompt as unknown as OpenAi.Chat.ChatCompletionMessageParam[],
      tools: this.tools,
    });

    console.log(answer);

    while (answer.choices[0].finish_reason === 'tool_calls') {
      const message = answer.choices[0].message;
      const response = await this.startTooling(message);
      prompt.push(message as any);
      prompt.push(...response);
      console.log('prompt', JSON.stringify(prompt));
      answer = await this.openAiClient.chat.completions.create({
        model: this.model,
        messages: prompt as unknown as OpenAi.Chat.ChatCompletionMessageParam[],
        tools: this.tools,
      });
    }

    return {
      status: 'success',
      data: {
        message: answer.choices[0].message.content,
      },
    };
  }

  async startTooling(
    answer: OpenAi.Chat.Completions.ChatCompletionMessage,
  ): Promise<ChatMessage[]> {
    const responses: ChatMessage[] = [];
    const toolCalls = answer.tool_calls;
    if (toolCalls === undefined) {
      return responses;
    }
    for (const toolCall of toolCalls) {
      if (
        'function' in toolCall &&
        toolCall.function.name === 'getAirportInfo'
      ) {
        const city = JSON.parse(
          (toolCall as any).function.arguments as any,
        ).city;
        const airportInfo = await this.getAirportInfo(city);
        responses.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: airportInfo
            ? `The country for the city ${city} is ${airportInfo}`
            : 'No information found',
        });
      } else if (
        'function' in toolCall &&
        toolCall.function.name === 'getCountryInfo'
      ) {
        const country = JSON.parse(
          (toolCall as any).function.arguments as any,
        ).country;
        const countryInfo = await this.getCountryInfo(country);
        responses.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: countryInfo || 'No information found',
        });
      }
    }
    return responses;
  }

  async getAirportInfo(city: string): Promise<string | null> {
    console.log('called with city:', city);
    if (!city) {
      return null;
    }
    const response = await axios.get<Airport[]>(
      `${this.airportApiPath}/airports`,
    );
    const airport = response.data.find((airport) =>
      airport.city.nameEn.toLowerCase().includes(city.toLowerCase()),
    );
    if (!airport) {
      return null;
    }
    const countryName = airport.country
      ? airport.country.nameEn
      : airport.city.country.nameEn;

    const result = `${city} is in  ${countryName} and it's airport name is ${airport.nameEn}.`;

    return result;
  }

  async getCountryInfo(country: string): Promise<string | null> {
    console.log('called with country:', country);
    if (!country) {
      return null;
    }
    const response = await axios.get<CountryInfo[]>(
      `${this.countriesApiPath}/name/${country}`,
    );
    if (!response.data || response.data.length === 0) {
      return null;
    }

    const countryInfo = response.data[0];
    return `The capital of ${country} is ${countryInfo.capital[0]}, the population is ${countryInfo.population}, and the region is ${countryInfo.region}.`;
  }
}
