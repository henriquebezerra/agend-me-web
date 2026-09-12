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
}

export type EstablishmentForm = {
  id: null;
  nome: string;
  slug: string;
  star: 0;
  avatar: null;
  uuidStorage: null;
  codigoInternacional: string;
  telefone: string;
  endereco: {
    rua: string;
    bairro: string;
    numero: number;
    cidade: string;
    estado: string;
    complemento?: string;
  };
};
