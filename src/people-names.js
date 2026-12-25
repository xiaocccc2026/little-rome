// Roman first and family names for the people in the streets (#54), the
// same ones in three languages. Both lists are longer than the number of
// people who carry a name at once.
const names = (rows) => rows.map(([zh, en, ja]) => Object.freeze({ 'zh-TW': zh, en, ja }));
export const PEOPLE_NAMES = Object.freeze({
  man: names([
    ['馬庫斯', 'Marcus', 'マルクス'], ['蓋烏斯', 'Gaius', 'ガイウス'], ['盧修斯', 'Lucius', 'ルキウス'],
    ['普布利烏斯', 'Publius', 'プブリウス'], ['昆圖斯', 'Quintus', 'クィントゥス'], ['提圖斯', 'Titus', 'ティトゥス'],
    ['提貝里烏斯', 'Tiberius', 'ティベリウス'], ['塞克斯圖斯', 'Sextus', 'セクストゥス'], ['奧盧斯', 'Aulus', 'アウルス'],
    ['德西穆斯', 'Decimus', 'デキムス'], ['格奈烏斯', 'Gnaeus', 'グナエウス'], ['斯普里烏斯', 'Spurius', 'スプリウス'],
    ['馬尼烏斯', 'Manius', 'マニウス'], ['塞爾維烏斯', 'Servius', 'セルウィウス'], ['阿庇烏斯', 'Appius', 'アッピウス'],
    ['努梅里烏斯', 'Numerius', 'ヌメリウス']
  ]),
  woman: names([
    ['尤利婭', 'Julia', 'ユリア'], ['科妮莉亞', 'Cornelia', 'コルネリア'], ['克勞迪婭', 'Claudia', 'クラウディア'],
    ['利維婭', 'Livia', 'リウィア'], ['奧雷利婭', 'Aurelia', 'アウレリア'], ['瓦萊麗婭', 'Valeria', 'ウァレリア'],
    ['弗拉維婭', 'Flavia', 'フラウィア'], ['安東尼婭', 'Antonia', 'アントニア'], ['艾米利婭', 'Aemilia', 'アエミリア'],
    ['法比婭', 'Fabia', 'ファビア'], ['圖利婭', 'Tullia', 'トゥッリア'], ['多米提婭', 'Domitia', 'ドミティア'],
    ['森普羅尼婭', 'Sempronia', 'センプロニア'], ['屋大維婭', 'Octavia', 'オクタウィア'], ['盧克蕾提婭', 'Lucretia', 'ルクレティア'],
    ['塞維利婭', 'Servilia', 'セルウィリア']
  ])
});
