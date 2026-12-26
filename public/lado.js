// Por qual saída cada trilha sai. lado vai de -1 (só L) a 1 (só R); 0 é o estéreo da gravação.
// Num lado só, a trilha vai inteira, com L e R somados na metade (a mesma altura de antes), e o outro lado fica mudo.
// Devolve quanto de cada canal vai para cada saída: [L no L, L no R, R no L, R no R]
export const matriz = p => p < 0 ? [1 + p / 2, 0, -p / 2, 1 + p] : [1 - p, p / 2, 0, 1 - p / 2];
