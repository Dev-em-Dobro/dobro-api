const YEAR = 365;

/**
 * "Tempo de acesso ao produto" de cada oferta da Hubla, em dias, por produto.
 * null = indeterminado.
 *
 * Só para o histórico: o arquivo exportado não traz o prazo nem o id do produto. No
 * webhook os dois vêm no aviso.
 * Lido em https://app.hub.la/edit/<produto>/offers/<oferta> em 25/12/2026.
 */
const HUBLA_OFFERS: Record<string, Record<string, number | null>> = {
  // DevQuest 2.0 - Dev em Dobro
  WYTPsZFrs0Qv4CHBdgRC: {
    Ez4OZaxlNBvPuRj7vY4V: YEAR,
    '4FUKpzWl5pKUEAFlFVvs': 2 * YEAR,
    '0E15nRagtTRyLoLkDAEC': 5 * YEAR,
    IWHlo5bFtBP7CuYboJxE: YEAR,
    xMetDYEAFfUlDeGB7JLo: YEAR,
    vY70qiPyrVITjyrNqgqW: YEAR,
    k784wy2uV3bytOUWnMVz: YEAR,
    SVUbSmxNOGxTjYiCsu6O: YEAR,
    QlFlYmXvasTEhat3IL0J: 2 * YEAR,
    TBfS1cm64gUX56LW4vvL: YEAR, // O nome diz 2 anos.
    jlg7JQRubkETGROtfOLq: 5 * YEAR,
  },
  // DevQuest 2.0 - Clássico
  '1LxnCKlB3bMlzFjxFRFb': {
    '8aH4cEEPOG7WyF00GrJ5': YEAR,
    '5epPnsx4CawYQ1tzFERW': YEAR, // O nome diz 2 anos.
    KkBpviucN7NXlQTKh0Yo: YEAR,
    dcSnJvaftryqW8fRJiyL: YEAR,
    AwIay9Yjj3LeGS8U0FBX: YEAR,
    YtsA9SgaSzmtVUe1T10U: 2 * YEAR,
    wElL4goXwhVmoy5HEnZK: YEAR,
    tQd2ghbSWq3xk9BrwgX5: YEAR,
    sgQzHMY32n6txMSFcVMg: YEAR,
    oihcY3qEkk6plqV7ynHu: YEAR,
    '9PGxsCH8Lffs1OxM7aKj': YEAR,
    EdjnBZJOaRuLPYmqwn0R: YEAR,
  },
  // DevQuest 2.0 - Imersão
  OShRXIZCyD4lyP0b9jAI: {
    J5tGjJxNSeh2m4OztJCh: YEAR,
    aJ9LP6hbrOG5e3Sl4oEG: YEAR,
    '1heezYmvgHKdK1xVgEty': 2 * YEAR,
    Sh2fySXHb18GTujMYw9L: YEAR,
    '1oTNiDYteZmEebutTwM6': YEAR,
    '8sMKMe0fqbon5eDwAqr1': YEAR,
  },
  // DevQuest Full Stack 2.0
  iFpBZ7ahoRDs44zsTUIH: {
    '5hNqPagpvOZYz5D3rWRX': YEAR,
    j7SvtWXAdWMeLZtSSmH3: YEAR,
  },
  // DevQuest Full Stack
  cvfd9p3VoqdKFhe2joGp: {
    ZB75yPGwQVElh55BxMpn: YEAR,
  },
  // DevQuest 2.0 - Black Friday
  mEQ8Qz3279gsXIifDlVD: {
    jVIhbag0lH57Ud1g3zkl: 2 * YEAR,
    '9Uz9TcXcU4SHmAQZs7Te': 5 * YEAR,
    JapXWnI3pCYdHLOKuMSg: 5 * YEAR,
    '6njIGlJgossHQysj6WA7': null,
    YKPMuMwSBhPBb7UUuDlX: null,
    NZKc6aZXwbD4ihw9vvPN: null,
    WzHaleRp5TWfaCiCyR2u: null,
    aOdZtdHjFnnoeWaVPNHy: null,
    aKMxLQaZtYwZO8NCHf74: null,
  },
  // Builders Club
  xbwxkAS9yevhYQMPfbGl: {
    VL3e0iDO3A32SyjJWr9S: 180,
    v1SsMcVXNip7Mn5A2pNH: null,
    XaY8QNfZlOO1XBgjzMfY: YEAR,
    iuuGi4K9xp2DMDMs7aZZ: YEAR,
    SFykfBk80jkM1sAVJKxV: 180,
    wXRjDlyPemlWX8ddBjcO: YEAR,
    MTV8GdOgQrUxNe4F9sC1: YEAR,
    vvyV7gd4OoxoekXDddVl: YEAR,
    '69SxoPJMIwM52XuzvxJ3': null,
  },
};

export const HUBLA_OFFER_INFO = new Map(
  Object.entries(HUBLA_OFFERS).flatMap(([productId, offers]) =>
    Object.entries(offers).map(
      ([offerId, accessDays]) => [offerId, { productId, accessDays }] as const,
    ),
  ),
);
