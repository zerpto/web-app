// How many digits a money input takes after the decimal separator: IDR is whole rupiah, any other
// currency of the sample data (USD, SGD) has cents.

export const moneyPlaces = (currency: string) => (currency === "IDR" ? 0 : 2);
