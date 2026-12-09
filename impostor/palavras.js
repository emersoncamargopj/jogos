// Categorias e palavras do Impostor. Para adicionar, é só incluir aqui.
export const CATEGORIAS = {
  "Comidas": ["Pizza", "Feijoada", "Coxinha", "Lasanha", "Sushi", "Hambúrguer", "Pão de queijo", "Brigadeiro", "Churrasco", "Pastel", "Açaí", "Tapioca", "Strogonoff", "Pipoca", "Sorvete", "Macarrão", "Esfiha", "Cachorro-quente", "Panqueca", "Bolo de cenoura", "Moqueca", "Cuscuz","Torta de limão", "Arroz-doce", "Batata frita"],
  "Animais": ["Cachorro", "Gato", "Elefante", "Girafa", "Leão", "Tubarão", "Pinguim", "Capivara", "Macaco", "Jacaré", "Coruja", "Papagaio", "Cavalo", "Vaca", "Tartaruga", "Polvo", "Golfinho", "Urso", "Zebra", "Canguru", "Cobra", "Abelha", "Formiga", "Tamanduá", "Lobo"],
  "Lugares": ["Praia", "Shopping", "Hospital", "Escola", "Aeroporto", "Cinema", "Academia", "Igreja", "Supermercado", "Estádio", "Restaurante", "Biblioteca", "Parque de diversões", "Farmácia", "Padaria", "Zoológico", "Rodoviária", "Banco", "Hotel", "Museu", "Delegacia", "Posto de gasolina", "Fazenda", "Praça", "Salão de beleza"],
  "Profissões": ["Médico", "Professor", "Bombeiro", "Policial", "Advogado", "Contador", "Cozinheiro", "Motorista de Uber", "Dentista", "Engenheiro", "Pedreiro", "Piloto de avião", "Cabeleireiro", "Jogador de futebol", "Veterinário", "Programador", "Padeiro", "Eletricista", "Jornalista", "Ator", "Garçom", "Carteiro", "Enfermeiro", "Mecânico", "Youtuber"],
  "Objetos": ["Celular", "Guarda-chuva", "Geladeira", "Óculos", "Mochila", "Travesseiro", "Escova de dentes", "Controle remoto", "Relógio", "Tesoura", "Cadeira", "Espelho", "Vela", "Chave", "Panela", "Violão", "Ventilador", "Lanterna", "Carteira", "Fone de ouvido", "Bola", "Livro", "Caneta", "Micro-ondas", "Bicicleta"],
  "Esportes": ["Futebol", "Vôlei", "Basquete", "Natação", "Tênis", "Boxe", "Skate", "Surfe", "Corrida", "Ciclismo", "Judô", "Handebol", "Xadrez", "Golfe", "Futsal", "Jiu-jítsu", "Musculação", "Beach tennis", "Ginástica", "Escalada"],
  "Escritório": ["Impressora", "Grampeador", "Cafezinho", "Reunião", "Planilha", "Ar-condicionado", "Crachá", "E-mail", "Post-it", "Chefe", "Happy hour", "Café da tarde", "Bebedouro", "Calculadora", "Clipe", "Pasta", "Carimbo", "Home office", "Férias", "Salário"],
  "Festa e rolê": ["Aniversário", "Churrasco de domingo", "Balada", "Casamento", "Show", "Karaokê", "Festa junina", "Carnaval", "Réveillon", "Chá de bebê", "Formatura", "Barzinho", "Piquenique", "Acampamento", "Viagem de carro"],
};

export const NOMES_CATEGORIAS = Object.keys(CATEGORIAS);

export function sortearPalavra(categoria) {
  const cat = categoria === "Aleatória" || !CATEGORIAS[categoria]
    ? NOMES_CATEGORIAS[Math.floor(Math.random() * NOMES_CATEGORIAS.length)]
    : categoria;
  const lista = CATEGORIAS[cat];
  return { categoria: cat, palavra: lista[Math.floor(Math.random() * lista.length)] };
}
