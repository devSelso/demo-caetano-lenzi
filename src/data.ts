// Dados do site. CRM-RS 106912, RQE 73558 (inventados); o WhatsApp é o da Splash Sistemas.
export const WA_MSG =
  'Oi, Selso! Vi o modelo de landing page de cirurgia plástica no site da Splash e quero um site assim.';
export const WA_URL = `https://wa.me/5551982135882?text=${encodeURIComponent(WA_MSG)}`;
export const MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Av.+Carlos+Gomes+1020+Porto+Alegre+RS';

export const principios = [
  { n: 'i.', t: 'Escuta', p: 'A consulta começa pelo que você quer entender e pelo que incomoda, nas suas palavras.' },
  { n: 'ii.', t: 'Clareza', p: 'Você ouve como é o procedimento, a recuperação, os riscos e as limitações. Toda cirurgia tem riscos.' },
  { n: 'iii.', t: 'Tempo', p: 'A decisão é sua e não tem prazo. Nem toda consulta termina em indicação de cirurgia.' },
];

export const procedimentos = [
  { t: 'Cirurgia da face e do nariz', p: 'Avaliação de queixas funcionais e estéticas da face e do nariz, conforme a avaliação médica.' },
  { t: 'Cirurgia da mama', p: 'Reconstrução, redução, aumento e correção, conforme a queixa e a avaliação médica.' },
  { t: 'Cirurgia do contorno corporal', p: 'Avaliação de queixas ligadas ao contorno do corpo, conforme a história e o exame de cada pessoa.' },
  { t: 'Cirurgia reparadora', p: 'Cicatrizes, retirada de lesões de pele e correções após traumas ou cirurgias anteriores.' },
];

export const passos = [
  { t: 'Conversa', p: 'Sua história, sua queixa, seus remédios, cirurgias anteriores e o que você espera da consulta.' },
  { t: 'Exame', p: 'Exame físico da região de interesse e avaliação do seu estado geral de saúde.' },
  { t: 'Opções e riscos', p: 'O médico explica o que existe, o que não é indicado no seu caso, e os riscos e a recuperação de cada caminho.' },
  { t: 'Sem compromisso', p: 'Você leva as informações para casa. Se decidir seguir, os exames e o planejamento vêm depois, em outro momento.' },
];

export const faq = [
  { q: 'Toda consulta termina em indicação de cirurgia?', a: 'Não. Em alguns casos a conduta é acompanhar, tratar sem cirurgia ou não operar. Só a avaliação médica define.' },
  { q: 'Existe risco?', a: 'Sim. Todo procedimento cirúrgico tem riscos. Eles são explicados na consulta, de acordo com o seu caso e o seu estado de saúde.' },
  { q: 'Posso ver fotos de resultados?', a: 'Este site não publica imagens de antes e depois. Na consulta, o médico explica o que é possível e quais são as limitações no seu caso. Os resultados variam de pessoa para pessoa.' },
  { q: 'Quanto custa?', a: 'Valores não são divulgados no site. Pergunte pelo WhatsApp na hora de agendar.' },
  { q: 'Atendem por plano de saúde?', a: 'O atendimento é particular. O consultório fornece recibo. Se o seu plano tem reembolso, quem define se há devolução e como pedir é o plano: confirme com ele antes de agendar.' },
  { q: 'Preciso decidir na primeira consulta?', a: 'Não. Você pode levar o tempo que precisar, e o médico recomenda que a decisão seja tomada com calma.' },
];
