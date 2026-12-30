export interface Address {
  rua: string;
  bairro: string;
  numero: number;
  cidade: string;
  estado: string;
  complemento?: string;
}

export interface Establishment {
  id: number;
  nome: string;
  slug?: string;
  star: number;
  avatar?: string;
  endereco: Address;
  uuidStorage?: string;
  codigoInternacional?: string;
  telefone?: string;
  capacidadeSimultanea: number;
}

export type EstablishmentRequest = {
  nome: string;
  slug: string;
  codigoInternacional: string;
  telefone: string;
  endereco: Address;
  capacidadeSimultanea: number;
};
