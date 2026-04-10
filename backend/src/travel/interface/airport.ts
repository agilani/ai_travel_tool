export interface Airport {
  id: number;
  nameEn: string;
  nameFr: string;
  iata: string;
  active: boolean;
  acceptingComplaints?: boolean;
  latitude?: string;
  longitude?: string;
  elevationFeet?: number;
  website?: string;
  wikipediaLink?: string;
  cityId: number;
  city: City;
  country: Country;
}

export interface City {
  id: number;
  nameEn: string;
  nameFr: string;
  countryId: number;
  country: Country;
}

export interface Country {
  id: number;
  nameEn: string;
  nameFr: string;
}
