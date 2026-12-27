import { apiArguments } from "../../../../src/features/catalog/schemas/api.schema";
import type {
  Package,
  PackageWithItems,
  PackageItem,
  CreatePackageInput,
  UpdatePackageInput,
} from "../../../../src/features/catalog/types/catalog-types";
import type { TrustedDataClient } from "../../db/repository";

export function createPackagesApi(repository: TrustedDataClient) {
  async function fetchPackages(
    workspaceId: string,
    activeOnly: boolean = false
  ): Promise<PackageWithItems[]> {
    apiArguments.fetchPackages.parse([workspaceId, activeOnly]);
    let query = repository
      .from('packages')
      .select('*, package_items(*, service:services(id, label, default_unit_price, is_active))')
      .eq('workspace_id', workspaceId);

    if (activeOnly) {
      query = query.eq('is_active', true);
    }

    query = query.order('name', { ascending: true });

    const { data, error } = await query;
    if (error) throw error;

    return ((data || []) as PackageWithItems[]).map((pkg) => {
      const items = (pkg.package_items || []) as PackageItem[];
      // Sort items by position
      items.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
      const calculated_total = items.reduce(
        (sum, item) => sum + (item.quantity ?? 1) * (item.unit_price ?? 0),
        0
      );
      return {
        ...pkg,
        package_items: items,
        calculated_total,
      } as PackageWithItems;
    });
  }

  async function fetchPackageById(
    workspaceId: string,
    packageId: string
  ): Promise<PackageWithItems> {
    apiArguments.fetchPackageById.parse([workspaceId, packageId]);
    const { data, error } = await repository
      .from('packages')
      .select('*, package_items(*, service:services(id, label, default_unit_price, is_active))')
      .eq('workspace_id', workspaceId)
      .eq('id', packageId)
      .single();

    if (error) throw error;

    const items = (data.package_items || []) as PackageItem[];
    items.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const calculated_total = items.reduce(
      (sum, item) => sum + (item.quantity ?? 1) * (item.unit_price ?? 0),
      0
    );

    return {
      ...data,
      package_items: items,
      calculated_total,
    } as PackageWithItems;
  }

  async function createPackage(input: CreatePackageInput): Promise<Package> {
    [input] = apiArguments.createPackage.parse([input]);
    const { data, error } = await repository.rpc("create_package", { input });
    if (error) throw error;
    return data as Package;
  }

  async function updatePackage(
    workspaceId: string,
    packageId: string,
    input: UpdatePackageInput
  ): Promise<Package> {
    [workspaceId, packageId, input] = apiArguments.updatePackage.parse([workspaceId, packageId, input]);
    const { data, error } = await repository.rpc("update_package", { workspaceId, packageId, input });
    if (error) throw error;
    return data as Package;
  }

  async function duplicatePackage(
    workspaceId: string,
    packageId: string,
    newName?: string
  ): Promise<string> {
    [workspaceId, packageId, newName] = apiArguments.duplicatePackage.parse([workspaceId, packageId, newName]);
    const { data, error } = await repository.rpc("duplicate_package", { p_workspace_id: workspaceId, p_package_id: packageId, p_new_name: newName || null });
    if (error) throw error;
    return data as string;
  }

  async function deletePackage(workspaceId: string, packageId: string): Promise<void> {
    apiArguments.deletePackage.parse([workspaceId, packageId]);
    const { error } = await repository
      .from('packages')
      .delete()
      .eq('workspace_id', workspaceId)
      .eq('id', packageId);

    if (error) throw error;
  }
  return { fetchPackages, fetchPackageById, createPackage, updatePackage, duplicatePackage, deletePackage };
}
