import { apiArguments } from '../schemas/api.schema';
import { callDomain } from '@/lib/domain-client';
import type { Package, PackageWithItems, CreatePackageInput, UpdatePackageInput } from '../types/catalog-types';

export async function fetchPackages(
  workspaceId: string,
  activeOnly: boolean = false
): Promise<PackageWithItems[]> {
  const args = apiArguments.fetchPackages.parse([workspaceId, activeOnly]);
  return callDomain<PackageWithItems[]>("fetchPackages", args);
}

export async function fetchPackageById(
  workspaceId: string,
  packageId: string
): Promise<PackageWithItems> {
  const args = apiArguments.fetchPackageById.parse([workspaceId, packageId]);
  return callDomain<PackageWithItems>("fetchPackageById", args);
}

export async function createPackage(input: CreatePackageInput): Promise<Package> {
  const args = apiArguments.createPackage.parse([input]);
  return callDomain<Package>("createPackage", args);
}

export async function updatePackage(
  workspaceId: string,
  packageId: string,
  input: UpdatePackageInput
): Promise<Package> {
  const args = apiArguments.updatePackage.parse([workspaceId, packageId, input]);
  return callDomain<Package>("updatePackage", args);
}

export async function duplicatePackage(
  workspaceId: string,
  packageId: string,
  newName?: string
): Promise<string> {
  const args = apiArguments.duplicatePackage.parse([workspaceId, packageId, newName]);
  return callDomain<string>("duplicatePackage", args);
}

export async function deletePackage(workspaceId: string, packageId: string): Promise<void> {
  const args = apiArguments.deletePackage.parse([workspaceId, packageId]);
  await callDomain<void>("deletePackage", args);
}
