"""Configure only the Google Cloud side of the Recall GitHub deployment."""
import json
import subprocess
import time

PROJECT = "recall-806ea"
NUMBER = "914616856493"
ACCOUNT = "recall-github"
EMAIL = f"{ACCOUNT}@{PROJECT}.iam.gserviceaccount.com"
POOL = "recall-github"
PROVIDER = "github-actions"
REPO = "1483749611"
ISSUER = "https://token.actions.githubusercontent.com"
LABEL = "Recall GitHub Actions 1483749611"
LOCATION = "--location=global"
GROUP = ["iam", "workload-identity-pools"]
RESOURCE = f"projects/{NUMBER}/locations/global/workloadIdentityPools/{POOL}"
MEMBER = f"principalSet://iam.googleapis.com/{RESOURCE}/attribute.repository_id/{REPO}"
MAPPING = {"google.subject": "assertion.sub", "attribute.repository_id": "assertion.repository_id"}
CONDITION = (
    "assertion.repository_owner_id == '352109948' && "
    f"assertion.repository_id == '{REPO}' && "
    "assertion.ref == 'refs/heads/main' && "
    "assertion.workflow_ref == 'pedrowenz-a17y/Recall/.github/workflows/firebase-deploy.yml@refs/heads/main' && "
    "assertion.event_name == 'workflow_dispatch'"
)
ROLES = ("roles/firebasehosting.admin", "roles/firebaserules.admin", "roles/datastore.indexAdmin",
         "roles/serviceusage.serviceUsageConsumer")


def cloud(*args, write=False):
    result = subprocess.run(
        ["gcloud", *args, "--project=" + PROJECT, "--quiet", "--format=json"],
        stdout=subprocess.PIPE, text=True, check=True,
    )
    if not write:
        return json.loads(result.stdout)


def check(ok, message):
    if not ok:
        raise SystemExit(message)


def configure():
    project = cloud("projects", "describe", PROJECT)
    check(str(project["projectNumber"]) == NUMBER, "Número de projeto inesperado. Operação cancelada.")
    print("Projeto", PROJECT, "·", NUMBER)
    print("Autorizar pedrowenz-a17y/Recall, publicação manual da main, por identidade federada.")
    print("O fluxo poderá publicar no Hosting e alterar as regras e os índices do Firestore.")
    print("Papéis no projeto", ", ".join(ROLES))
    print("Conta de serviço dedicada:", EMAIL)
    print("Serão ativadas APIs de identidade e configurados o pool e o provedor do GitHub.")
    print("Nenhuma chave será gerada. Este script não altera o plano de faturamento.")
    check(input("Digite SIM para autorizar ou Enter para cancelar. ").strip() == "SIM", "Cancelado.")
    cloud("services", "enable", "iam.googleapis.com", "iamcredentials.googleapis.com",
          "sts.googleapis.com", "cloudresourcemanager.googleapis.com", write=True)
    accounts = cloud("iam", "service-accounts", "list")
    existing = next((a for a in accounts if a["email"] == EMAIL), None)
    check(not existing or (existing.get("displayName") in (LABEL, ACCOUNT) and not existing.get("disabled")),
          "A conta de serviço já existe com outra configuração. Confira o IAM antes de prosseguir.")
    policy = cloud("projects", "get-iam-policy", PROJECT)
    for binding in policy.get("bindings", []):
        if "serviceAccount:" + EMAIL in binding.get("members", []):
            check(binding["role"] in ROLES and not binding.get("condition"),
                  "A conta possui atribuições diferentes das esperadas. Confira o IAM.")
    pools = cloud(*GROUP, "list", LOCATION)
    pool = next((p for p in pools if p["name"] == RESOURCE), None)
    if pool:
        check(pool.get("displayName") in (LABEL, POOL) and pool.get("state") == "ACTIVE" and not pool.get("disabled"),
              "O pool existente tem outra configuração. Confira a federação de identidade.")
    else:
        cloud(*GROUP, "create", POOL, LOCATION, "--display-name=" + LABEL, write=True)
    provider_args = [LOCATION, "--workload-identity-pool=" + POOL]
    providers = cloud(*GROUP, "providers", "list", *provider_args)
    if not providers:
        cloud(*GROUP, "providers", "create-oidc", PROVIDER, *provider_args, "--issuer-uri=" + ISSUER,
              "--attribute-mapping=" + ",".join(k + "=" + v for k, v in MAPPING.items()),
              "--attribute-condition=" + CONDITION, write=True)
        providers = cloud(*GROUP, "providers", "list", *provider_args)
    check(len(providers) == 1 and providers[0]["name"] == RESOURCE + "/providers/" + PROVIDER,
          "O pool não é exclusivo do provedor esperado.")
    provider = cloud(*GROUP, "providers", "describe", PROVIDER, *provider_args)
    check(provider.get("state") == "ACTIVE" and not provider.get("disabled")
          and provider.get("oidc", {}).get("issuerUri") == ISSUER
          and not provider["oidc"].get("allowedAudiences")
          and provider.get("attributeMapping") == MAPPING and provider.get("attributeCondition") == CONDITION,
          "O provedor não possui as restrições esperadas. Acesso não concedido.")
    if not existing:
        cloud("iam", "service-accounts", "create", ACCOUNT, "--display-name=" + LABEL, write=True)
        time.sleep(10)
    bindings = cloud("iam", "service-accounts", "get-iam-policy", EMAIL).get("bindings", [])
    for binding in bindings:
        check(binding["role"] == "roles/iam.workloadIdentityUser" and binding["members"] == [MEMBER]
              and not binding.get("condition"), "A conta tem outros vínculos. Confira o IAM.")
    for role in ROLES:
        cloud("projects", "add-iam-policy-binding", PROJECT, "--member=serviceAccount:" + EMAIL,
              "--role=" + role, "--condition=None", write=True)
    cloud("iam", "service-accounts", "add-iam-policy-binding", EMAIL, "--member=" + MEMBER,
          "--role=roles/iam.workloadIdentityUser", "--condition=None", write=True)
    print("Acesso configurado. Aguarde cinco minutos e solicite a publicação pelo GitHub no chat.")


if __name__ == "__main__":
    try:
        configure()
    except subprocess.CalledProcessError:
        raise SystemExit("O Google recusou ou não concluiu uma etapa. Confira o erro acima. Podem existir alterações parciais.")
