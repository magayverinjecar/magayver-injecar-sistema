-- ETAPA 6 — a pagina do cliente deixa de receber os ITENS e os VALORES
--
-- POR QUE ISTO EXISTE
-- A pagina /vistoria/:id (o link das fotos e o QR da etiqueta do vidro)
-- mostrava, depois da aprovacao, o quadro "Servico autorizado" com cada
-- servico, cada peca, o preco, o desconto e o total. Como ela le a OS ao vivo,
-- qualquer preco ajustado depois mudava tambem na tela do cliente. O dono
-- decidiu (01/12/2026): os valores vao SO pelo PDF que a oficina manda; a
-- pagina do cliente fica com as fotos, a vistoria e a proxima troca de oleo.
--
-- A tela ja nao mostra o quadro. Este SQL fecha a outra metade: o banco para
-- de MANDAR os itens e os valores para o celular do cliente (esconder so na
-- tela deixaria tudo legivel para quem abre as ferramentas do navegador).
--
-- O QUE MUDA em relacao a etapa 5: saem os campos `itens` e `descontoGeral`.
-- Todo o resto e IGUAL, linha por linha — inclusive a conferencia do
-- telefone. `assinar_os` usa so `ok`, `id` e `fonte`: nao e afetada.
--
-- COMO RODAR
-- Supabase -> SQL Editor -> cole TUDO -> Run. So troca o corpo da funcao.
-- Rode DEPOIS que o sistema novo estiver publicado (com o sistema antigo no
-- ar, a nota apareceria vazia por alguns minutos).
--
-- PARA DESFAZER: rode de novo o SQL-etapa5-pagina-do-cliente.sql (volta a
-- mandar os itens e os valores).

create or replace function public.os_do_cliente(p_id text, p_tel text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_os      jsonb;
  v_alvo    text;
  v_cli     jsonb;
  v_vei     jsonb;
  v_tel     text;
  v_digitos text;
  v_fonte   text := 'ordens';
begin
  v_digitos := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g');
  if length(v_digitos) < 8 then
    return jsonb_build_object('erro', 'telefone-curto');
  end if;

  select o.data into v_os from public.ordens o where o.id = p_id;

  -- Rascunho aponta para a OS de verdade: o link mandado no WhatsApp continua
  -- valendo depois que a recepcao finaliza a entrada.
  if v_os is not null and v_os ->> 'redirectPara' is not null then
    v_alvo := v_os ->> 'redirectPara';
    select o.data into v_os from public.ordens o where o.id = v_alvo;
  end if;

  -- Fichas antigas, anteriores a unificacao, ainda tem links por ai.
  if v_os is null then
    select c.data into v_os from public.checklists c where c.id = p_id;
    v_fonte := 'checklists';
  end if;

  if v_os is null then
    return jsonb_build_object('erro', 'nao-encontrada');
  end if;

  -- Telefone: o da OS, senao o do cadastro do cliente.
  v_tel := v_os ->> 'clienteTelefone';
  if coalesce(v_tel, '') = '' and v_os ->> 'clienteId' is not null then
    select c.data into v_cli from public.clientes c where c.id = v_os ->> 'clienteId';
    v_tel := coalesce(v_cli ->> 'telefone', v_cli ->> 'celular', '');
  end if;
  v_tel := regexp_replace(coalesce(v_tel, ''), '\D', '', 'g');

  -- Sem telefone cadastrado NAO libera.
  if length(v_tel) < 8 then
    return jsonb_build_object('erro', 'sem-telefone');
  end if;

  if not (v_tel = v_digitos or v_tel like '%' || v_digitos) then
    return jsonb_build_object('erro', 'telefone-nao-confere');
  end if;

  if v_os ->> 'veiculoId' is not null then
    select v.data into v_vei from public.veiculos v where v.id = v_os ->> 'veiculoId';
  end if;

  -- Lista fechada. O telefone NAO volta: ele e a chave. Itens e valores NAO
  -- saem (etapa 6): os valores vao so pelo PDF da oficina.
  return jsonb_build_object(
    'ok', true,
    'fonte', v_fonte,
    'id', coalesce(v_alvo, p_id),
    'os', jsonb_strip_nulls(jsonb_build_object(
      'clienteNome',    coalesce(nullif(v_os ->> 'clienteNome', ''), v_cli ->> 'nome', ''),
      'veiculoModelo',  coalesce(nullif(v_os ->> 'veiculoModelo', ''),
                                 btrim(concat_ws(' ', v_vei ->> 'marca', v_vei ->> 'modelo')), ''),
      'veiculoPlaca',   coalesce(nullif(v_os ->> 'veiculoPlaca', ''), v_vei ->> 'placa', ''),
      'assinatura',     coalesce(v_os ->> 'assinatura', '') <> '',
      'criadoEm',       v_os -> 'criadoEm',
      'fotos',          v_os -> 'fotos',
      'inspecaoVisual', v_os -> 'inspecaoVisual',
      'status',         v_os -> 'status',
      'dataEntrada',    v_os -> 'dataEntrada',
      'dataConclusao',  v_os -> 'dataConclusao',
      'dataEntrega',    v_os -> 'dataEntrega',
      'kmEntrada',      v_os -> 'kmEntrada',
      'etiquetaOleo',   v_os -> 'etiquetaOleo'
    ))
  );
end;
$$;

-- As permissoes nao mudam com `create or replace`, mas ficam aqui por garantia.
revoke all on function public.os_do_cliente(text, text) from public;
grant execute on function public.os_do_cliente(text, text) to anon, authenticated;

-- CONFERENCIA (opcional): a linha abaixo deve devolver 'nao-encontrada' — so
-- prova que a funcao nova esta no lugar e respondendo.
select public.os_do_cliente('conferencia-etapa6', '00000000') ->> 'erro' as resultado;
