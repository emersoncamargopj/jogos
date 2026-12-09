// Listas extras usadas no Quem Sou Eu? e na Mímica & Desenho.
import { CATEGORIAS } from "../impostor/palavras.js";

export const EXTRAS = {
  "Personagens": ["Batman", "Homem-Aranha", "Chaves", "Mônica", "Cebolinha", "Bob Esponja", "Shrek", "Mario", "Pikachu", "Harry Potter", "Branca de Neve", "Cinderela", "Saci", "Curupira", "Papai Noel", "Super-Homem", "Mulher-Maravilha", "Pinóquio", "Peter Pan", "Seu Madruga", "Chapeuzinho Vermelho", "Mickey", "Pato Donald", "Scooby-Doo", "Homer Simpson", "Darth Vader", "Sonic", "Hulk", "Tarzan", "Mulan"],
  "Famosos": ["Pelé", "Neymar", "Anitta", "Xuxa", "Silvio Santos", "Faustão", "Ivete Sangalo", "Roberto Carlos", "Gisele Bündchen", "Ronaldinho", "Ayrton Senna", "Luan Santana", "Marília Mendonça", "Whindersson Nunes", "Galvão Bueno", "Ana Maria Braga", "Tiririca", "Gusttavo Lima", "Cristiano Ronaldo", "Messi", "Michael Jackson", "Beyoncé", "Taylor Swift", "Albert Einstein", "Santos Dumont"],
  "Filmes e séries": ["Titanic", "Tropa de Elite", "O Rei Leão", "Toy Story", "Cidade de Deus", "Harry Potter", "Vingadores", "Procurando Nemo", "Frozen", "La Casa de Papel", "Round 6", "Stranger Things", "Friends", "Os Simpsons", "O Auto da Compadecida", "Matrix", "Jurassic Park", "Star Wars", "Carros", "Minions"],
};

export const ACOES = ["Escovar os dentes", "Andar de bicicleta", "Pescar", "Tirar uma selfie", "Trocar uma fralda", "Pular corda", "Dirigir um ônibus", "Fazer um bolo", "Tocar guitarra", "Lavar louça", "Surfar", "Pintar uma parede", "Passar roupa", "Jogar boliche", "Andar de skate", "Ordenhar uma vaca", "Fazer embaixadinha", "Pentear o cabelo", "Pegar um táxi", "Remar um barco", "Acender uma fogueira", "Mergulhar", "Montar a cavalo", "Fazer yoga", "Assistir um filme de terror", "Comer espaguete", "Atender o telefone", "Varrer a casa", "Escalar uma montanha", "Lutar boxe"];

export const TODAS = { ...CATEGORIAS, ...EXTRAS };
